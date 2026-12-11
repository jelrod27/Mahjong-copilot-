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

  it('enforces lock, host privileges, reaction cooldown, reports and guest revocation', () => {
    const { seats: [a, b], send, room } = lobby(2);
    const guestId = b.seats[1].guestId!;
    expect(() => send(start(b))).toThrow();
    const report = { ...auth(a), op: 'report', reason: 'name', guestId } as const;
    send(report);
    send(report);
    expect(room.reports).toHaveLength(1);
    expect(send(poll(b))).not.toHaveProperty('reports');
    const react = { ...auth(b), op: 'react', reaction: 'Hello' } as const;
    send(react);
    expect(send(poll(a)).seats[1].reaction).toBe('Hello');
    expect(() => send(react)).toThrow();
    advance(4_000);
    expect(send(poll(a)).seats[1].reaction).toBeNull();
    send({ ...auth(a), op: 'kick', guestId });
    expect(() => send(poll(b))).toThrow();
    expect(() => send(join(a.code))).toThrow();
    send({ ...auth(a), op: 'lock', locked: false });
    const replacement = send(join(a.code));
    expect(replacement.seats[1].guestId).not.toBe(guestId);
    send({ ...auth(a), op: 'leave' });
    expect(send(poll(replacement)).host).toBe(1);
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
