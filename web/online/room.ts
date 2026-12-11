import { createHash, randomInt, randomUUID } from 'node:crypto';
import { getSeatWinds } from '@/engine/matchManager';
import { getAIDecision, getAIClaimDecision } from '@/engine/ai';
import { redactFor } from '@/engine/redaction';
import { calculateScore, calculatePayment } from '@/engine/scoring';
import {
  applyAction, buildWinScoringContext, canActInClaimWindow, getLegalClaims, initializeGame,
} from '@/engine/turnManager';
import type { GameAction, ScoringResult } from '@/engine/types';
import { GamePhase, type GameState } from '@/models/GameState';
import type { Intent, Reaction, RoomRequest, RoomView } from './protocol';
import { RoomError } from './requests';

const NPC_NAMES = ['Riko', 'Mei', 'Hana', 'Yuki'];
const PUBLIC_NAMES = ['Crane', 'Lotus', 'Peach', 'Plum'];
const SEAT_IDS = ['east', 'south', 'west', 'north'] as const;
const DISCONNECT_MS = 15_000;
const NPC_DELAY_MS = 750;
const CLAIM_MS = 10_000;
export const PUBLIC_WAIT_MS = 12_000;

interface Guest {
  id: string;
  keyHash: string;
  assignment?: string;
  name: string;
  lastSeen: number;
  waiting: boolean;
  wins: number;
  hands: number;
  points: number;
  reaction?: { text: Reaction; at: number };
}

export interface Room {
  cup: RoomView['cup'];
  lastCup: RoomView['lastCup'];
  lastResult: RoomView['lastResult'];
  code: string;
  public: boolean;
  createdAt: number;
  host: number;
  locked: boolean;
  guests: (Guest | null)[];
  reports: { author: string; subject: string; name: string; reason: string; at: number }[];
  revision: number;
  handNumber: number;
  humansAtDeal: number;
  game: GameState | null;
  scoring: ScoringResult | null;
  deadline: number;
}

export function newRoom(code: string, isPublic: boolean, now: number): Room {
  return {
    cup: null, lastCup: null, lastResult: null, code, public: isPublic, createdAt: now, host: 0, locked: false, guests: [null, null, null, null],
    reports: [], revision: 0, handNumber: 0, humansAtDeal: 0, game: null, scoring: null,
    deadline: isPublic ? now + PUBLIC_WAIT_MS : 0,
  };
}

function digest(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

export function seatToken(code: string, ticket: string) {
  return digest('seat:' + code + ':' + ticket);
}

export function hasTicket(room: Room, ticket?: string) {
  if (!ticket) return false;
  const hash = digest(seatToken(room.code, ticket));
  return room.guests.some(g => g?.keyHash === hash);
}

function present(guest: Guest | null, now: number): guest is Guest {
  return !!guest && now - guest.lastSeen < DISCONNECT_MS;
}

function selectHost(room: Room, now: number) {
  if (present(room.guests[room.host], now)) return;
  const next = room.guests.findIndex(g => present(g, now));
  if (next !== -1) room.host = next;
}

function automated(room: Room, seat: number, now: number): boolean {
  const guest = room.guests[seat];
  return !present(guest, now) || guest.waiting;
}

function deal(room: Room, now: number) {
  // All reserved seats belong to this deal. Only guests arriving later wait.
  for (const guest of room.guests) if (guest) guest.waiting = false;
  const aiPlayers = room.guests.flatMap((_, index) =>
    automated(room, index, now) ? [{ index, difficulty: 'easy' as const }] : []);
  room.humansAtDeal = 4 - aiPlayers.length;
  room.handNumber++;
  room.scoring = null;
  // A Club Cup lasts exactly four hands, each seat deals once.
  const dealerIndex = room.cup?.completed ?? 0;
  room.game = initializeGame({
    seed: 'room-v1:' + Buffer.from(Array.from({ length: 143 }, (_, i) => randomInt(144 - i))).toString('hex'),
    dealerIndex, seatWinds: getSeatWinds(dealerIndex, 4),
    playerNames: room.guests.map((g, i) => present(g, now) ? g.name : NPC_NAMES[i]),
    aiPlayers, seatIds: SEAT_IDS, humanPlayerId: SEAT_IDS[0], minFaan: 0,
  });
  step(room, dealerIndex, { type: 'DRAW' }, now);
}

function settle(room: Room, game: GameState) {
  const winner = game.players.findIndex(p => p.id === game.winnerId);
  const context = buildWinScoringContext(game);
  const deltas = game.drawResult?.scoreChanges ?? [0, 0, 0, 0];
  if (winner >= 0 && context) {
    const player = game.players[winner];
    const score = calculateScore(player.hand, player.melds, context);
    score.payment = calculatePayment(score, winner, context.discarderIndex, context.isSelfDrawn);
    room.scoring = score;
    for (const payment of score.payment.payments) {
      deltas[payment.fromPlayerIndex] -= payment.amount;
      deltas[payment.toPlayerIndex] += payment.amount;
    }
  }
  room.lastResult = {
    hand: room.handNumber, winner: game.players[winner]?.name ?? null,
    faan: room.scoring?.totalFan ?? 0, changes: [...deltas],
  };
  if (room.cup) {
    room.cup.completed++;
    room.cup.points = room.cup.points.map((score, seat) => score + deltas[seat]);
    if (room.cup.completed === 4) {
      room.lastCup = { names: game.players.map(p => p.name), points: [...room.cup.points] };
    }
  }
  room.guests.forEach((guest, seat) => {
    if (!guest || guest.waiting || game.players[seat].isAI) return;
    guest.hands++;
    guest.points += deltas[seat];
    if (winner === seat) guest.wins++;
  });
}

// The revision denotes the decision window. Private claim responses neither
// expose other players' intentions nor invalidate a concurrent legal response.
function step(room: Room, seat: number, action: GameAction, now: number) {
  const game = room.game!;
  const next = applyAction(game, game.players[seat].id, action);
  if (!next) throw new RoomError('That move is no longer available.');
  room.game = next;
  if (next.phase === GamePhase.FINISHED) {
    room.revision++;
    room.deadline = 0;
    settle(room, next);
  } else if (next.turnPhase === 'draw') {
    step(room, next.currentPlayerIndex, { type: 'DRAW' }, now);
  } else if (game.turnPhase !== 'claim' || next.turnPhase !== 'claim') {
    room.revision++;
    room.deadline = now + (next.turnPhase === 'claim' ? CLAIM_MS : next.turnTimeLimit * 1000);
  }
}

// An idle room needs no process. Each request checks the old deadline before
// accepting input. Bound work to one discard plus any immediate claim replies.
function tick(room: Room, now: number) {
  if (!room.game && room.public && now >= room.deadline) deal(room, now);
  const game = room.game;
  if (!game || game.phase !== GamePhase.PLAYING) return;
  // Keep NPC cover through the end of an open claim window on reconnect.
  // Switching only for non-winners would disclose the NPC's pending claim.
  game.players.forEach((player, seat) => {
    const npc = automated(room, seat, now);
    if (npc === player.isAI || (!npc && game.turnPhase === 'claim')) return;
    game.players[seat] = {
      ...player, isAI: npc, aiDifficulty: npc ? 'easy' : undefined,
      name: npc ? NPC_NAMES[seat] : room.guests[seat]!.name,
    };
  });
  if (game.turnPhase === 'discard') {
    const seat = game.currentPlayerIndex;
    const player = game.players[seat];
    if (automated(room, seat, now)) {
      if (now < room.deadline - game.turnTimeLimit * 1000 + NPC_DELAY_MS) return;
      step(room, seat, getAIDecision(game, seat).action, now);
    } else if (now >= room.deadline) {
      step(room, seat, { type: 'DISCARD', tile: player.hand[player.hand.length - 1] }, now);
    }
  }
  const window = room.game;
  if (!window || window.phase !== GamePhase.PLAYING || window.turnPhase !== 'claim') return;
  for (const [seat, player] of window.players.entries()) {
    if (!canActInClaimWindow(window, player.id)) continue;
    if (automated(room, seat, now)) {
      step(room, seat, getAIClaimDecision(window, seat, getLegalClaims(window, seat)).action, now);
    } else if (now >= room.deadline) {
      step(room, seat, { type: 'PASS' }, now);
    }
  }
}

function resolveIntent(game: GameState, seat: number, intent: Intent): GameAction {
  // Reconstruct every tile from the authoritative hand, ignoring any
  // client-supplied metadata, and reject unknown or duplicate physical IDs.
  function resolve(id: string) {
    const tile = game.players[seat].hand.find(t => t.id === id);
    if (!tile) throw new RoomError('Choose a tile from your hand.');
    return tile;
  }
  switch (intent.type) {
    case 'DISCARD':
    case 'DECLARE_KONG':
      return { type: intent.type, tile: resolve(intent.tileId) };
    case 'CLAIM':
      return { type: 'CLAIM', claimType: intent.claimType, tilesFromHand: intent.tileIds.map(resolve) };
    default:
      return { type: intent.type };
  }
}

function view(room: Room, viewer: number, token: string, now: number): RoomView {
  const game = room.game && room.guests[viewer] && !room.guests[viewer].waiting ? redactFor(room.game, viewer) : null;
  const phase = !room.game ? 'lobby' : room.game.phase === GamePhase.PLAYING ? 'playing' : 'finished';
  return {
    code: room.code, public: room.public, host: room.host, viewer, token, locked: room.locked,
    cup: room.cup, lastCup: room.lastCup, lastResult: room.lastResult,
    createdAt: room.createdAt, revision: room.revision, handNumber: room.handNumber,
    humansAtDeal: room.humansAtDeal, remainingMs: Math.max(0, room.deadline - now), phase, game,
    seats: room.guests.map((g, i) => ({
      name: g?.name ?? NPC_NAMES[i], guestId: g?.id ?? null,
      npc: automated(room, i, now), disconnected: !!g && !present(g, now),
      waiting: g?.waiting ?? false, wins: g?.wins ?? 0, hands: g?.hands ?? 0, points: g?.points ?? 0,
      reaction: g?.reaction && now - g.reaction.at < 4000 ? g.reaction.text : null,
    })),
    claims: game && phase === 'playing' && canActInClaimWindow(game, game.players[viewer].id)
      ? getLegalClaims(game, viewer) : [],
    scoring: game ? room.scoring : null,
  };
}

// Derive a different seat credential for each room. A retried join returns
// that seat even if the response to the first join was lost.
function addGuest(room: Room, name: string, now: number, ticket?: string): RoomView {
  const token = ticket ? seatToken(room.code, ticket) : randomUUID();
  if (hasTicket(room, ticket)) return updateRoom(room, { op: 'poll', token, code: room.code }, now);
  if (room.locked) throw new RoomError('The host locked this room.');
  let viewer = room.guests.indexOf(null);
  if (viewer < 0) viewer = room.guests.findIndex(g => g && now - g.lastSeen >= 90_000);
  if (viewer < 0) throw new RoomError('This room is full.');
  if (room.guests[viewer]) removeGuest(room, viewer, now);
  room.guests[viewer] = {
    name: room.public ? PUBLIC_NAMES[viewer] : name, id: randomUUID(), keyHash: digest(token),
    lastSeen: now, waiting: room.game !== null, wins: 0, hands: 0, points: 0,
  };
  selectHost(room, now);
  if (room.public && !room.game && room.guests.every(Boolean)) deal(room, now);
  return view(room, viewer, token, now);
}

function removeGuest(room: Room, seat: number, now: number) {
  room.guests[seat] = null;
  if (room.guests.every(g => !g)) {
    room.locked = false;
    room.cup = null;
    room.lastResult = null;
  }
  if (room.game && !room.guests.some(g => g && !g.waiting)) {
    // Waiting guests inherit completed Cup scores. The next deal uses
    // cup.completed as its dealer, replaying the interrupted hand.
    room.game = null;
    room.scoring = null;
    room.revision++;
    room.deadline = room.public ? now + PUBLIC_WAIT_MS : 0;
    for (const guest of room.guests) if (guest) guest.waiting = false;
  }
  selectHost(room, now);
}

/** Mutates a request-local copy. Only a successful compare-and-set publishes it. */
export function updateRoom(room: Room, input: RoomRequest, now: number): RoomView {
  if (input.op === 'create' || input.op === 'find' || input.op === 'join') {
    return addGuest(room, input.name, now, input.ticket);
  }
  if (!('token' in input)) throw new RoomError('Invalid seat.', 403);
  const hash = digest(input.token);
  const viewer = room.guests.findIndex(g => g?.keyHash === hash);
  const guest = room.guests[viewer];
  if (!guest) throw new RoomError('Your seat has expired. Join again.', 403);
  if (now - guest.lastSeen >= 3_000) guest.lastSeen = now;
  selectHost(room, now);
  // An abandoned hand must not settle on a due NPC turn during departure.
  if (input.op !== 'leave' && input.op !== 'kick') tick(room, now);
  if (input.op === 'start' || input.op === 'lock' || input.op === 'kick') {
    if (viewer !== room.host) throw new RoomError('Only the host can do that.');
    if (room.public && input.op !== 'start') throw new RoomError('Private rooms only.');
  }
  switch (input.op) {
    case 'start':
      if (room.revision !== input.revision || room.game?.phase === GamePhase.PLAYING) {
        throw new RoomError('A hand has already started.');
      }
      if (input.cup) {
        if (room.public || (room.cup && room.cup.completed < 4)) throw new RoomError('Cannot start another cup.');
        room.cup = { completed: 0, points: [0, 0, 0, 0] };
      } else if (room.cup?.completed === 4) {
        room.cup = null;
      }
      deal(room, now);
      break;
    case 'act':
      if (guest.waiting || room.revision !== input.revision || room.game?.phase !== GamePhase.PLAYING) {
        throw new RoomError('That turn has ended. Check the board.');
      }
      step(room, viewer, resolveIntent(room.game, viewer, input.action), now);
      break;
    case 'leave':
      removeGuest(room, viewer, now);
      break;
    case 'lock':
      room.locked = input.locked;
      break;
    case 'react':
      if (guest.reaction && now - guest.reaction.at < 4_000) throw new RoomError('Please wait before reacting.');
      guest.reaction = { text: input.reaction, at: now };
      break;
    case 'report':
    case 'kick': {
      const index = room.guests.findIndex(g => g?.id === input.guestId);
      const target = room.guests[index];
      if (!target || index === viewer) throw new RoomError('Choose another guest.');
      if (input.op === 'kick') {
        removeGuest(room, index, now);
        room.locked = true;
      } else if (!room.reports.some(r => r.author === guest.id && r.subject === target.id)) {
        room.reports.push({ author: guest.id, subject: target.id, name: target.name, reason: input.reason, at: now });
        room.reports = room.reports.slice(-25);
      }
      break;
    }
  }
  tick(room, now);
  return view(room, viewer, input.token, now);
}
