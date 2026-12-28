/**
 * Match launch factories — keep mode-specific roster/minFaan/seed out of the
 * live game-loop hook.
 */

import { MatchState, GameMode } from '@/models/MatchState';
import type { GameState } from '@/models/GameState';
import { initializeMatch } from '@/engine/matchManager';
import { resolveMatchRoster, NpcRosterMode } from '@/lib/rosterRotation';
import { RosterId, getRoster } from '@/lib/cosmetics';
import { getFloor, floorSupportCast } from '@/lib/parlour';
import { dailySeed } from '@/lib/dailyHand';
import { NPCS } from '@/content/npcs';

const HUMAN_ID = 'human-player';

// Older saves used player-0 … player-3. The solo board and the next deal
// expect human-player and ai_1 … ai_3. Keep references tied to the same seat.
export function restoreSoloSeats(match: MatchState, game: GameState | null) {
  if (!game || match.humanPlayerId === HUMAN_ID) return { match, game };

  const ids = new Map(game.players.map((p, i) => [p.id, i === 0 ? HUMAN_ID : `ai_${i}`]));
  const seat = (id: string) => ids.get(id) ?? id;
  const bySeat = <T>(values: Record<string, T>) =>
    Object.fromEntries(Object.entries(values).map(([id, value]) => [seat(id), value]));
  const draw = game.drawResult;
  const restored: GameState = {
    ...game,
    players: game.players.map(p => ({ ...p, id: seat(p.id) })),
    playerDiscards: bySeat(game.playerDiscards),
    lastDiscardedBy: game.lastDiscardedBy && seat(game.lastDiscardedBy),
    claimablePlayers: game.claimablePlayers.map(seat),
    passedPlayers: game.passedPlayers.map(seat),
    pendingClaims: game.pendingClaims.map(c => ({ ...c, playerId: seat(c.playerId) })),
    actionLog: game.actionLog?.map(entry => ({ ...entry, playerId: seat(entry.playerId) })),
    turnHistory: game.turnHistory.map(t => ({ ...t, playerId: seat(t.playerId) })),
    winnerId: game.winnerId && seat(game.winnerId),
    finalScores: bySeat(game.finalScores),
    drawResult: draw?.reason === 'wallExhausted'
      ? { ...draw, tenpaiPlayerIds: draw.tenpaiPlayerIds.map(seat), notenPlayerIds: draw.notenPlayerIds.map(seat) }
      : draw,
  };
  return {
    game: restored,
    match: {
      ...match,
      humanPlayerId: HUMAN_ID,
      currentHand: match.phase === 'playing' ? restored : null,
      handResults: match.handResults.map(h => ({ ...h, winnerId: h.winnerId && seat(h.winnerId) })),
    },
  };
}

export interface LaunchMatchResult {
  match: MatchState;
  difficulty: 'easy' | 'medium' | 'hard';
  /** Roster id resolved for standard games (for portrait sync). */
  resolvedRoster?: RosterId;
}

export function launchDailyMatch(date?: string): LaunchMatchResult {
  const seats = getRoster('default').seats;
  const match = initializeMatch({
    mode: 'single',
    difficulty: 'medium',
    playerNames: ['You', NPCS[seats.right].name, NPCS[seats.top].name, NPCS[seats.left].name],
    humanPlayerId: HUMAN_ID,
    minFaan: 1,
    seed: dailySeed(date ? new Date(date) : undefined),
    aiSeats: [
      { index: 1, difficulty: 'medium', personality: NPCS[seats.right].personality },
      { index: 2, difficulty: 'medium', personality: NPCS[seats.top].personality },
      { index: 3, difficulty: 'medium', personality: NPCS[seats.left].personality },
    ],
  });
  return { match, difficulty: 'medium' };
}

export function launchParlourMatch(parlourFloor: number): LaunchMatchResult | null {
  const floorDef = getFloor(parlourFloor);
  if (!floorDef) return null;

  const rival = NPCS[floorDef.rival];
  const [castA, castB] = floorSupportCast(floorDef.floor);
  const supportDifficulty = floorDef.difficulty === 'hard' ? 'medium' : 'easy';
  const match = initializeMatch({
    mode: 'quick',
    difficulty: floorDef.difficulty,
    playerNames: ['You', NPCS[castA].name, rival.name, NPCS[castB].name],
    humanPlayerId: HUMAN_ID,
    minFaan: floorDef.minFaan,
    aiSeats: [
      { index: 1, difficulty: supportDifficulty, personality: NPCS[castA].personality },
      { index: 2, difficulty: floorDef.difficulty, personality: rival.personality },
      { index: 3, difficulty: supportDifficulty, personality: NPCS[castB].personality },
    ],
  });
  return { match, difficulty: floorDef.difficulty };
}

export function launchStandardMatch(opts: {
  difficulty: 'easy' | 'medium' | 'hard';
  mode: GameMode;
  minFaan: number;
  npcRosterMode: NpcRosterMode;
  fixedNpcRoster: RosterId;
}): LaunchMatchResult {
  const matchRoster = resolveMatchRoster(opts.npcRosterMode, opts.fixedNpcRoster);
  const seats = getRoster(matchRoster).seats;
  const match = initializeMatch({
    mode: opts.mode,
    difficulty: opts.difficulty,
    playerNames: ['You', NPCS[seats.right].name, NPCS[seats.top].name, NPCS[seats.left].name],
    humanPlayerId: HUMAN_ID,
    minFaan: opts.minFaan,
    aiSeats: [
      { index: 1, difficulty: opts.difficulty, personality: NPCS[seats.right].personality },
      { index: 2, difficulty: opts.difficulty, personality: NPCS[seats.top].personality },
      { index: 3, difficulty: opts.difficulty, personality: NPCS[seats.left].personality },
    ],
  });
  return {
    match,
    difficulty: opts.difficulty,
    resolvedRoster: matchRoster,
  };
}
