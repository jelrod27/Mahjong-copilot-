import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { randomInt } from 'node:crypto';
import { POST } from '@/app/api/rooms/route';
import { resetRateLimits } from '@/lib/apiRateLimit';
import { isHiddenTile, TileFactory, TileSuit } from '@/models/Tile';
import { initializeGame } from '@/engine/turnManager';
import { GamePhase } from '@/models/GameState';
import { newRoom, updateRoom, PUBLIC_WAIT_MS } from '../room';
import { memoryStore, roomStore, serveRoom } from '../store';
import { parseRequest } from '../requests';
import type { RoomRequest, RoomView } from '../protocol';

vi.mock('node:crypto', async importOriginal => {
  const actual = await importOriginal<typeof import('node:crypto')>();
  return { ...actual, randomInt: vi.fn(actual.randomInt) };
});

function fixedDeal() {
  // A repeatable legal sequence of Fisher-Yates swaps for full-hand tests.
  vi.mocked(randomInt).mockImplementation((max: number) => Math.floor(max / 2));
}

beforeEach(() => {
  vi.mocked(randomInt).mockReset();
  vi.useFakeTimers();
  vi.setSystemTime(1_000_000);
  vi.stubEnv('UPSTASH_REDIS_REST_URL', undefined);
  vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', undefined);
  resetRateLimits();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const auth = ({ code, token }: RoomView) => ({ code, token });
const poll = (v: RoomView) => ({ ...auth(v), op: 'poll' as const });
const start = (v: RoomView) => ({ ...auth(v), op: 'start' as const, revision: v.revision });
const create = { op: 'create', name: 'Sam' } as const;
const join = (code: string) => ({ op: 'join' as const, code, name: 'Lee' });
const advance = (delta: number) => vi.setSystemTime(Date.now() + delta);

function lobby(count: number) {
  const room = newRoom('ROOM0001', false, Date.now());
  const send = (input: RoomRequest) => updateRoom(room, input, Date.now());
  const seats = [send(create)];
  for (let i = 1; i < count; i++) seats.push(send(join(room.code)));
  return { room, send, seats };
}

function winningTiles() {
  const dots = TileFactory.getAllTiles().filter(tile => tile.suit === TileSuit.DOT);
  const hand = [1, 2, 3, 4].flatMap(n => dots.filter(tile => tile.number === n).slice(0, 3));
  hand.push(...dots.filter(tile => tile.number === 5).slice(0, 2));
  return hand;
}

function giveDealerWinningDraw(room: ReturnType<typeof newRoom>) {
  const game = room.game!;
  const hand = winningTiles();
  game.players[game.currentPlayerIndex].hand = hand;
  game.lastDrawnTile = hand[13];
}

describe('room authority', () => {
  it.each([1, 2, 3, 4])('keeps identities independent of the %i active guests and redacts each seat', count => {
    const { room, seats, send } = lobby(count);
    send(start(seats[0]));
    const whole = room.game!;
    expect(whole.seed).toMatch(/^room-v1:[a-f0-9]{286}$/);
    const replay = initializeGame({
      playerNames: whole.players.map(p => p.name), humanPlayerId: 'east', aiPlayers: [], seed: whole.seed,
    });
    expect(replay.players[1].hand).toEqual(whole.players[1].hand);
    expect(whole.players.map(p => p.id)).toEqual(['east', 'south', 'west', 'north']);
    expect(whole.players.filter(p => p.isAI)).toHaveLength(4 - count);
    for (const [index, seat] of seats.entries()) {
      const state = send(poll(seat));
      expect(state.humansAtDeal).toBe(count);
      expect(state.game!.wall.every(isHiddenTile)).toBe(true);
      expect(state.game!.players[index].hand).toEqual(whole.players[index].hand);
      expect(JSON.stringify(state)).not.toContain(whole.seed);
      for (let i = 0; i < 4; i++) {
        if (i !== index) expect(state.game!.players[i].hand.every(isHiddenTile)).toBe(true);
        if (i !== index && seats[i]) expect(JSON.stringify(state)).not.toContain(seats[i].token);
      }
    }
  });

  it('reserves a dropped seat, hands off the host and restores credentials without rewinding', () => {
    const { seats: [a, b], send } = lobby(2);
    const initial = send(start(a));
    advance(16_000);
    const covered = send(poll(b));
    expect(covered.seats[0]).toMatchObject({ disconnected: true, npc: true });
    expect(covered.host).toBe(1);
    expect(covered.revision).toBeGreaterThan(initial.revision);
    const back = send(poll(a));
    expect(back.seats[0]).toMatchObject({ disconnected: false, npc: false });
    expect(back.game!.turnHistory).toEqual(covered.game!.turnHistory);
    expect(back.host).toBe(1);
  });

  it('keeps a shared deadline and claim priority across simultaneous responses', () => {
    const { room, seats: [a, b, c], send } = lobby(3);
    const initial = send(start(a));
    const game = room.game!;
    const dots = (n: number) => TileFactory.getAllTiles().filter(t => t.suit === TileSuit.DOT && t.number === n);
    game.players[0].hand = [dots(3)[0]];
    game.players[1].hand = [dots(1)[0], dots(2)[0], dots(8)[0]];
    game.players[2].hand = [dots(3)[1], dots(3)[2], dots(9)[0]];
    game.players[3].hand = [];
    const window = send({ ...auth(a), op: 'act', revision: initial.revision,
      action: { type: 'DISCARD', tileId: dots(3)[0].id } });
    const claim = (index: number, claimType: 'pung' | 'chow') => ({
      op: 'act' as const, revision: window.revision,
      action: { type: 'CLAIM' as const, claimType, tileIds: game.players[index].hand.slice(0, 2).map(t => t.id) },
    });
    advance(500);
    send({ ...auth(b), ...claim(1, 'chow') });
    const waiting = send(poll(c));
    expect(waiting.game!.pendingClaims).toEqual([]);
    expect(waiting.revision).toBe(window.revision);
    expect(waiting.remainingMs).toBe(9_500);
    expect(waiting.claims[0].claimType).toBe('pung');
    const after = send({ ...auth(c), ...claim(2, 'pung') });
    expect(after.game!.currentPlayerIndex).toBe(2);
    expect(after.game!.players[2].melds[0].type).toBe('pung');
  });

  it('handles a real hand to completion, records standings, admits the next guest and starts fresh', () => {
    fixedDeal();
    const { room, seats: [host], send } = lobby(1);
    let state = send(start(host));
    const late = send(join(host.code));
    expect(late.game).toBeNull();
    expect(late.seats[1].waiting).toBe(true);
    expect(() => send({ ...auth(late), op: 'act', revision: state.revision, action: { type: 'PASS' } })).toThrow();
    for (let i = 0; i < 600 && state.phase !== 'finished'; i++) {
      advance(5_000);
      state = send(poll(host));
      send(poll(late));
    }
    expect(state.phase).toBe('finished');
    expect(state.game!.phase).toBe(GamePhase.FINISHED);
    expect(state.seats[0].hands).toBe(1);
    expect(state.seats[1].hands).toBe(0);
    expect(send(poll(host)).seats[0].hands).toBe(1);
    expect(room.humansAtDeal).toBe(1);
    const next = send(start(state));
    expect(next.handNumber).toBe(2);
    expect(next.humansAtDeal).toBe(2);
    expect(send(poll(late)).game!.players[1].isAI).toBe(false);
    expect(() => send(start(state))).toThrow();
  });

  it('allows only the host to deal', () => {
    const { seats: [, guest], send } = lobby(2);
    expect(() => send(start(guest))).toThrow(/host/);
  });

  it('keeps one report per guest pair and omits reports from the room view', () => {
    const { seats: [a, b], send, room } = lobby(2);
    const report = { ...auth(a), op: 'report', reason: 'name', guestId: b.seats[1].guestId! } as const;
    send(report);
    send(report);
    expect(room.reports).toHaveLength(1);
    expect(send(poll(b))).not.toHaveProperty('reports');
  });

  it('expires reactions after four seconds and prevents repeats during that window', () => {
    const { seats: [a, b], send } = lobby(2);
    const react = { ...auth(b), op: 'react', reaction: 'Hello' } as const;
    send(react);
    expect(send(poll(a)).seats[1].reaction).toBe('Hello');
    expect(() => send(react)).toThrow();
    advance(4_000);
    expect(send(poll(a)).seats[1].reaction).toBeNull();
  });

  it('revokes a removed guest’s credentials and locks the room', () => {
    const { seats: [a, b], send } = lobby(2);
    const guestId = b.seats[1].guestId!;
    send({ ...auth(a), op: 'kick', guestId });
    expect(() => send(poll(b))).toThrow(/expired/);
    expect(send(poll(a)).locked).toBe(true);
    send({ ...auth(a), op: 'lock', locked: false });
    expect(send(join(a.code)).seats[1].guestId).not.toBe(guestId);
  });

  it('rejects new arrivals until the host unlocks the room', () => {
    const { seats: [a], send } = lobby(1);
    send({ ...auth(a), op: 'lock', locked: true });
    expect(() => send(join(a.code))).toThrow(/locked/);
    send({ ...auth(a), op: 'lock', locked: false });
    expect(send(join(a.code)).viewer).toBe(1);
  });

  it('hands hosting to a remaining guest on departure', () => {
    const { seats: [a, b], send } = lobby(2);
    send({ ...auth(a), op: 'leave' });
    expect(send(poll(b)).host).toBe(1);
  });

  it('restores the hand and legal actions for an occupant absent at the deal', () => {
    const { room, seats: [dealer, host], send } = lobby(2);
    advance(16_000);
    const startView = send(start(host));
    expect(startView.humansAtDeal).toBe(1);
    expect(startView.seats[0]).toMatchObject({ disconnected: true, npc: true });
    const late = send(join(room.code));
    const back = send(poll(dealer));
    expect(back.game?.players[0]).toMatchObject({ name: 'Sam', isAI: false, hand: room.game!.players[0].hand });
    expect(back.humansAtDeal).toBe(1);
    expect(back.seats[0]).toMatchObject({ disconnected: false, npc: false, waiting: false });
    const tileId = back.game!.players[0].hand[0].id;
    send({ ...auth(dealer), op: 'act', revision: back.revision, action: { type: 'DISCARD', tileId } });
    expect(room.game!.turnHistory[0].tile?.id).toBe(tileId);
    expect(send(poll(late)).game).toBeNull();
  });

  it('keeps a pending NPC win private and credits the NPC if the guest reconnects mid-claim', () => {
    const { room, seats: [host, away, peer], send } = lobby(3);
    advance(16_000);
    send(poll(host));
    send(poll(peer));
    const initial = send(start(host));
    const game = room.game!;
    const hand = winningTiles();
    const discard = hand.pop()!;
    game.players[0].hand = [discard];
    game.players[1].hand = hand;
    game.players[2].hand = TileFactory.getAllTiles().filter(t => t.suit === TileSuit.DOT && t.number === 5).slice(2);
    game.players[3].hand = [];
    send({ ...auth(host), op: 'act', revision: initial.revision, action: { type: 'DISCARD', tileId: discard.id } });
    send(poll(away));
    const pending = send(poll(peer));
    expect(pending.game!.pendingClaims).toEqual([]);
    const result = send({ ...auth(peer), op: 'act', revision: pending.revision, action: { type: 'PASS' } });
    expect(result.lastResult?.winner).toBe('Mei');
    expect(result.seats[1].wins).toBe(0);
  });

  it.each(['before', 'after'])('scores an NPC win for the Cup seat only when a guest disconnected %s the deal', when => {
    const { room, seats: [dealer, peer], send } = lobby(2);
    if (when === 'before') advance(16_000);
    send({ ...start(when === 'before' ? peer : dealer), cup: true });
    giveDealerWinningDraw(room);
    advance(16_000);
    const result = send(poll(peer));
    expect(result.lastResult?.winner).toBe('Riko');
    expect(result.cup!.points[0]).toBeGreaterThan(0);
    expect(result.seats[0]).toMatchObject({ hands: 0, points: 0, wins: 0 });
    expect(send(poll(dealer)).seats[0].wins).toBe(0);
  });
});

describe('serialized room transport', () => {
  it('handles concurrent joins and rejects stale, unauthorized and forged actions', async () => {
    const store = memoryStore();
    const send = (req: RoomRequest) => serveRoom(req, store);
    const a = await send(create);
    const peers = await Promise.all([1, 2, 3].map(() => send(join(a.code))));
    expect(new Set(peers.map(p => p.viewer)).size).toBe(3);
    await expect(send(join(a.code))).rejects.toThrow(/full/);
    await expect(send({ ...poll(a), token: 'bad' })).rejects.toMatchObject({ status: 403 });
    const initial = await send(start(a));
    const tile = initial.game!.players[0].hand[0];
    const discard = { ...auth(a), op: 'act', revision: initial.revision,
      action: { type: 'DISCARD', tileId: tile.id, tile: { ...tile, suit: 'nonsense' } } } as const;
    await expect(send({ ...discard, action: { type: 'DISCARD', tileId: 'bad' } })).rejects.toThrow();
    await expect(send({ ...discard, token: peers[0].token })).rejects.toThrow();
    const results = await Promise.allSettled([send(discard), send(discard)]);
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect((await send(poll(a))).game!.lastDiscardedTile).toEqual(tile);
    advance(8 * 24 * 3600 * 1000);
    await expect(send(poll(a))).rejects.toMatchObject({ status: 404 });
  });

  it('groups players in one public pool then fills the next room after the deadline', async () => {
    const store = memoryStore();
    const find = () => serveRoom({ op: 'find', name: 'Untrusted' }, store);
    const [a, b] = await Promise.all([find(), find()]);
    expect(a.code).toBe(b.code);
    expect(a.viewer).not.toBe(b.viewer);
    expect(JSON.stringify(a)).not.toContain('Untrusted');
    advance(PUBLIC_WAIT_MS);
    const started = await serveRoom(poll(a), store);
    expect(started.phase).toBe('playing');
    expect(started.humansAtDeal).toBe(2);
    const next = await find();
    expect(next.code).not.toBe(a.code);
    expect(next.phase).toBe('lobby');
  });

  it('reads the assignment and public queue in one Redis request and prefers the assignment on retry', async () => {
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://store.invalid');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test');
    const queue = 'mahjong:rooms:v1:casual';
    const entries = new Map([[queue, 'ROOM0001']]);
    const commands: string[] = [];
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      const [op, ...args] = JSON.parse(String(init.body));
      commands.push(op);
      const read = (key: string) => entries.get(key) ?? null;
      if (op === 'GET') return Response.json({ result: read(args[0]) });
      if (op === 'MGET') return Response.json({ result: args.map(read) });
      const [, count, room, assignment, , snapshot, , code] = args;
      expect([op, count]).toEqual(['EVAL', 2]);
      entries.set(room, snapshot);
      entries.set(assignment, code);
      return Response.json({ result: 1 });
    });

    const request = { op: 'find', name: 'Sam', ticket: crypto.randomUUID(), requestId: crypto.randomUUID() } as const;
    const seat = await serveRoom(request, roomStore());
    expect(seat.code).toBe('ROOM0001');
    const admission = commands.splice(0);
    entries.set(queue, 'ROOM0002');
    expect((await serveRoom(request, roomStore())).token).toBe(seat.token);
    expect({ admission, retry: commands }).toEqual({ admission: ['MGET', 'GET', 'EVAL'], retry: ['MGET', 'GET'] });
  });

  it('rejects malformed intents and unsupported operations', () => {
    const base = { op: 'act', code: 'ABCDEFGH', token: 'key', revision: 1 };
    for (const req of [null, {}, { ...base, op: 'delete' }, { ...base, action: { type: 'DRAW' } },
      { ...base, action: { type: 'CLAIM', claimType: 'win', tileIds: ['bad'] } },
      { ...base, action: { type: 'CLAIM', claimType: 'kong', tileIds: [1, 2, 3] } },
      { op: 'join', name: 'bad' }, { ...create, name: '<html>' }]) {
      expect(() => parseRequest(req)).toThrow();
    }
  });

  it('fails closed without production storage and never serves a local fallback for a broken provider', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    expect(roomStore).toThrow(/unavailable/);
    vi.stubEnv('UPSTASH_REDIS_REST_URL', 'https://store.invalid');
    vi.stubEnv('UPSTASH_REDIS_REST_TOKEN', 'test');
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('', { status: 503 })));
    await expect(serveRoom(create, roomStore())).rejects.toThrow();
  });

  it('supports the POST interface without caching seat credentials', async () => {
    const post = (data: unknown) => POST(new Request('http://localhost/api/rooms', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    }));
    const response = await post(create);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.status).toBe(200);
    const room = await response.json();
    expect((await post(poll(room))).status).toBe(200);
    expect((await post({ ...poll(room), token: 'invalid' })).status).toBe(403);
    expect((await post({ bad: 1 })).status).toBe(400);
    expect((await post({ bad: 'x'.repeat(2048) })).status).toBe(413);
  });
});

it('deduplicates lost create, join and matching responses without sharing seat keys', async () => {
  const store = memoryStore();
  const ticket = crypto.randomUUID();
  const request = { ...create, ticket, requestId: crypto.randomUUID() };
  const first = await serveRoom(request, store);
  const retry = await serveRoom(request, store);
  expect(retry.token).toBe(first.token);
  expect(retry.code).toBe(first.code);
  const joiner = { ...join(first.code), ticket: crypto.randomUUID() };
  const second = await serveRoom(joiner, store);
  expect((await serveRoom(joiner, store)).token).toBe(second.token);
  const find = { op: 'find', ticket, name: 'Sam' } as const;
  const found = await serveRoom(find, store);
  expect(found.token).not.toBe(first.token);
  expect((await serveRoom(find, store)).token).toBe(found.token);
  expect((await serveRoom(poll(found), store)).seats.filter(s => !s.npc)).toHaveLength(1);
});

it('restores the last guest after a full public lobby rotates and its timer expires', async () => {
  const store = memoryStore();
  const find = () => ({ op: 'find' as const, ticket: crypto.randomUUID(), requestId: crypto.randomUUID(), name: 'Guest' });
  for (let i = 0; i < 3; i++) await serveRoom(find(), store);
  const request = find();
  const fourth = await serveRoom(request, store);
  expect(fourth.phase).toBe('playing');
  expect((await serveRoom(find(), store)).code).not.toBe(fourth.code);
  advance(15_000);
  const recovered = await serveRoom(request, store);
  expect(recovered.token).toBe(fourth.token);
  expect(recovered.viewer).toBe(3);
});

it('returns an abandoned private hand to the lobby for late arrivals', () => {
  const { seats: [host], send } = lobby(1);
  send(start(host));
  const late = send(join(host.code));
  send({ op: 'leave', ...auth(host) });
  const ready = send(poll(late));
  expect(ready.phase).toBe('lobby');
  expect(ready.host).toBe(late.viewer);
  expect(send(start(ready)).phase).toBe('playing');
});

it('runs a four-hand Club Cup, rotates the dealer and retains the last recap', () => {
  fixedDeal();
  const { seats: [host, other], send } = lobby(2);
  expect(() => send({ ...start(other), cup: true })).toThrow(/host/);
  let state = send({ ...start(host), cup: true });
  const totals = [0, 0, 0, 0];
  for (let i = 0; i < 4; i++) {
    expect(state.game!.players[i].isDealer).toBe(true);
    expect(state.game!.currentPlayerIndex).toBe(i);
    expect(state.cup?.completed).toBe(i);
    for (let step = 0; step < 500 && state.phase === 'playing'; step++) {
      advance(5_000);
      state = send(poll(host));
    }
    expect(state.phase).toBe('finished');
    expect(state.lastResult?.hand).toBe(i + 1);
    state.lastResult!.changes.forEach((change, seat) => { totals[seat] += change; });
    expect(state.cup).toEqual({ completed: i + 1, points: totals });
    expect(totals.reduce((sum, n) => sum + n, 0)).toBe(0);
    if (i < 3) expect(() => send({ ...start(state), cup: true })).toThrow(/another cup/);
    state = send(start(state));
    expect(state.lastResult?.hand).toBe(i + 1);
  }
  expect(state.cup).toBeNull();
  expect(state.lastCup?.points).toEqual(totals);
  const late = send(join(host.code));
  expect(late.game).toBeNull();
  expect(late.lastCup?.names[late.viewer]).toBe('Hana');
  expect(late.lastCup?.points).toEqual(totals);
});

it('promotes a waiting host and redeals the interrupted Cup hand without losing prior seat scores', () => {
  const { room, seats: [host], send } = lobby(1);
  const first = send({ ...start(host), cup: true });
  giveDealerWinningDraw(room);
  const finished = send({ ...auth(host), op: 'act', revision: first.revision, action: { type: 'DECLARE_WIN' } });
  const points = [...finished.cup!.points];
  expect(points[0]).toBeGreaterThan(0);
  const interrupted = send(start(finished));
  const late = send(join(room.code));
  // A due NPC turn must not settle an abandoned hand on the last player's way out.
  giveDealerWinningDraw(room);
  advance(1_000);
  send({ op: 'leave', ...auth(host) });
  const promoted = send(poll(late));
  expect(promoted.phase).toBe('lobby');
  expect(promoted.host).toBe(late.viewer);
  expect(promoted.cup).toEqual({ completed: 1, points });
  expect(promoted.lastResult).toEqual(finished.lastResult);
  const redealt = send(start(promoted));
  expect(redealt.game!.currentPlayerIndex).toBe(interrupted.game!.currentPlayerIndex);
  expect(redealt.game!.players[1]).toMatchObject({ isDealer: true, isAI: false });
  expect(redealt.cup).toEqual({ completed: 1, points });
});

it('lets a waiting host redeal when removing the last participant during a Cup', () => {
  const { room, seats: [host], send } = lobby(1);
  send({ ...start(host), cup: true });
  giveDealerWinningDraw(room);
  advance(16_000);
  const waiting = send(join(room.code));
  expect(waiting.host).toBe(waiting.viewer);
  const promoted = send({ ...auth(waiting), op: 'kick', guestId: host.seats[0].guestId! });
  expect(promoted.phase).toBe('lobby');
  expect(promoted.locked).toBe(true);
  expect(promoted.cup).toEqual({ completed: 0, points: [0, 0, 0, 0] });
  expect(send(start(promoted)).game!.players[waiting.viewer].isAI).toBe(false);
});

it('redeals for waiting guests when a full room replaces its last stale participant', () => {
  const { room, seats: [host], send } = lobby(1);
  send({ ...start(host), cup: true });
  for (let i = 0; i < 3; i++) expect(send(join(room.code)).game).toBeNull();
  advance(90_000);
  const replacement = send(join(room.code));
  expect(replacement.viewer).toBe(host.viewer);
  expect(replacement.phase).toBe('lobby');
  expect(replacement.seats.every(seat => !seat.waiting)).toBe(true);
  expect(replacement.cup).toEqual({ completed: 0, points: [0, 0, 0, 0] });
  expect(() => send(poll(host))).toThrow(/expired/);
  expect(send(start(replacement)).game).not.toBeNull();
});

it('drops the active Cup when the last guest leaves an empty private room', () => {
  const { seats: [host], send } = lobby(1);
  send({ ...start(host), cup: true });
  send({ op: 'leave', ...auth(host) });
  const next = send(join(host.code));
  expect(next.cup).toBeNull();
  expect(next.lastResult).toBeNull();
  expect(send(start(next)).game!.players[0].isDealer).toBe(true);
});
