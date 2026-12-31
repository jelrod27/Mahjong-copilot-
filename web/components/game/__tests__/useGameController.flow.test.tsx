/**
 * Game-flow integration tests for useGameController.
 *
 * Covers: initialization (fresh + daily), saved-game resume paths, claim
 * option arming / auto-pass timeout, scoring on hand-over, and the AI
 * special-action fallback that prevents game stalls.
 *
 * Mock strategy mirrors useGameController.timers.test.tsx — engine surface
 * is fully mocked; real models (Tile, GameState, MatchState) run as-is so
 * serialization round-trips work.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { GamePhase, PlayerAction } from '@/models/GameState';
import { TileSuit, TileType, WindTile, type Tile } from '@/models/Tile';
import type { GameState } from '@/models/GameState';
import type { MatchState } from '@/models/MatchState';
import { SAVE_VERSION } from '@/lib/savedGameValidator';
import soundManager from '@/lib/soundManager';
import musicEngine from '@/lib/musicEngine';

// ---- Mocks ----------------------------------------------------------------

vi.mock('@/lib/soundManager', () => ({
  default: { play: vi.fn(), setEnabled: vi.fn(), isEnabled: () => false },
}));

vi.mock('@/lib/musicEngine', () => ({
  default: { duck: vi.fn() },
}));

const applyActionMock = vi.fn();
vi.mock('@/engine/turnManager', () => ({
  applyAction: (...args: unknown[]) => applyActionMock(...args),
  buildWinScoringContext: (...args: unknown[]) => buildWinScoringContextMock(...args),
  // Delegate to the claiming mock so tests arm claims in one place
  getLegalClaims: (...args: unknown[]) => getAvailableClaimsMock(...args),
  // Win-availability gates — default to "no win offered" so flow tests that
  // don't exercise winning aren't forced to stub them.
  canDeclareSelfDrawnWin: vi.fn(() => false),
  scoreSelfDrawnHand: vi.fn(() => null),
  // Pure predicate mirrored from the real module so claim-window tests exercise
  // real eligibility rather than a blanket `true`.
  canActInClaimWindow: (
    state: { claimablePlayers: string[]; passedPlayers: string[]; pendingClaims: { playerId: string }[] },
    playerId: string,
  ) =>
    state.claimablePlayers.includes(playerId) &&
    !state.passedPlayers.includes(playerId) &&
    !state.pendingClaims.some(c => c.playerId === playerId),
}));

const buildWinScoringContextMock = vi.fn(() => null);

const advanceMatchMock = vi.fn((m: MatchState) => m);
const startNextHandMock = vi.fn((m: MatchState) => m);
const initializeMatchMock = vi.fn();
vi.mock('@/engine/matchManager', () => ({
  initializeMatch: (...args: unknown[]) => initializeMatchMock(...args),
  advanceMatch: (...args: unknown[]) =>
    advanceMatchMock(...(args as [MatchState, GameState, never])),
  startNextHand: (...args: unknown[]) => startNextHandMock(...(args as [MatchState])),
}));

const getAvailableClaimsMock = vi.fn(() => [] as unknown[]);
vi.mock('@/engine/claiming', () => ({
  getBestClaimSubmission: vi.fn(() => null),
}));

vi.mock('@/engine/winDetection', () => ({
  canPlayerWin: vi.fn(() => false),
  calculateShanten: vi.fn(() => 8),
}));

const calculateScoreMock = vi.fn(() => ({ fan: 0, faans: [], totalFan: 0 }));
vi.mock('@/engine/scoring', () => ({
  calculateScore: (...args: unknown[]) => calculateScoreMock(...args),
  calculatePayment: vi.fn(() => ({ winner: 0, losers: [0, 0, 0] })),
  flowerFans: vi.fn(() => []),
  // Real value: the controller compares against it to pick the win sound, so a
  // stubbed threshold would make the limit-fanfare tests assert nothing.
  LIMIT_FAN: 10,
}));

const getAIDecisionMock = vi.fn(() => ({ action: { type: 'PASS' } }));
vi.mock('@/engine/ai', () => ({
  getAIDecision: (...args: unknown[]) => getAIDecisionMock(...args),
  getAIClaimDecision: vi.fn(() => ({ action: { type: 'PASS' } })),
}));

vi.mock('@/engine/tutor', () => ({
  getTutorAdvice: vi.fn(() => null),
}));

// The tenpai effect calls TileFactory.getAllTiles — make it a no-op.
vi.mock('@/models/Tile', async () => {
  const actual = await vi.importActual<typeof import('@/models/Tile')>('@/models/Tile');
  return {
    ...actual,
    TileFactory: { ...actual.TileFactory, getAllTiles: () => [] },
  };
});

vi.mock('@/lib/dailyHand', () => ({ dailySeed: vi.fn(() => 'daily-2026-06-11') }));

// Import after mocks so the module picks up the mocked deps.
import useGameController from '../useGameController';

// ---- Test fixtures --------------------------------------------------------

const HUMAN_ID = 'human-player';

function makeTile(id: string, num = 1): Tile {
  return {
    id,
    suit: TileSuit.DOT,
    type: TileType.SUIT,
    number: num,
    nameEnglish: `${num} Dot`,
    nameChinese: '',
    nameJapanese: '',
    assetPath: '',
  };
}

function makeGame(overrides: Partial<GameState> = {}): GameState {
  const hand = [makeTile('t1', 1), makeTile('t2', 2)];
  const base = {
    id: 'g1',
    variant: 'hk',
    phase: GamePhase.PLAYING,
    turnPhase: 'discard' as const,
    players: [
      {
        id: HUMAN_ID, name: 'You', isAI: false, hand, melds: [], score: 0,
        seatWind: WindTile.EAST, isDealer: true, flowers: [],
      },
      {
        id: 'ai1', name: 'AI 1', isAI: true, hand: [], melds: [], score: 0,
        seatWind: WindTile.SOUTH, isDealer: false, flowers: [],
      },
      {
        id: 'ai2', name: 'AI 2', isAI: true, hand: [], melds: [], score: 0,
        seatWind: WindTile.WEST, isDealer: false, flowers: [],
      },
      {
        id: 'ai3', name: 'AI 3', isAI: true, hand: [], melds: [], score: 0,
        seatWind: WindTile.NORTH, isDealer: false, flowers: [],
      },
    ],
    currentPlayerIndex: 0,
    wall: [],
    deadWall: [],
    discardPile: [],
    playerDiscards: {},
    pendingClaims: [],
    claimablePlayers: [],
    passedPlayers: [],
    prevailingWind: WindTile.EAST,
    lastDrawnTile: hand[0],
    turnTimeLimit: 20,
    finalScores: {},
    createdAt: new Date(),
    turnHistory: [],
  } as unknown as GameState;
  return { ...base, ...overrides };
}

function makeMatch(game: GameState): MatchState {
  return {
    mode: 'quick', difficulty: 'easy', currentRound: WindTile.EAST,
    handNumber: 1, totalHandsPlayed: 0, initialDealerIndex: 0,
    currentDealerIndex: 0, initialDealerHasRotated: false,
    playerScores: [500, 500, 500, 500], startingScore: 500,
    handResults: [], currentHand: game, phase: 'playing',
    playerNames: ['You', 'AI 1', 'AI 2', 'AI 3'], humanPlayerId: HUMAN_ID,
  };
}

// ---- Tests ----------------------------------------------------------------

const passesByHuman = () => applyActionMock.mock.calls.filter(
  ([, playerId, action]) => playerId === HUMAN_ID && action.type === 'PASS',
);

beforeEach(() => {
  vi.useFakeTimers();
  applyActionMock.mockReset();
  advanceMatchMock.mockClear();
  initializeMatchMock.mockReset();
  getAvailableClaimsMock.mockReset();
  getAvailableClaimsMock.mockReturnValue([]);
  buildWinScoringContextMock.mockReset();
  buildWinScoringContextMock.mockReturnValue(null);
  calculateScoreMock.mockReset();
  calculateScoreMock.mockReturnValue({ fan: 0, faans: [], totalFan: 0 });
  getAIDecisionMock.mockReset();
  getAIDecisionMock.mockReturnValue({ action: { type: 'PASS' } });
  vi.mocked(soundManager.play).mockClear();
  vi.mocked(musicEngine.duck).mockClear();
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
});

describe('initialization', () => {
  it('fresh start: calls initializeMatch with correct mode and difficulty', () => {
    const game = makeGame();
    const match = makeMatch(game);
    initializeMatchMock.mockReturnValue(match);

    const { result } = renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });

    expect(initializeMatchMock).toHaveBeenCalledTimes(1);
    const opts = initializeMatchMock.mock.calls[0][0] as Record<string, unknown>;
    expect(opts.mode).toBe('quick');
    expect(opts.difficulty).toBe('easy');
    expect(result.current.game).not.toBeNull();
    expect(result.current.match).not.toBeNull();
  });

  it('daily mode: calls initializeMatch with seed, mode=single, difficulty=medium', () => {
    const game = makeGame();
    const dailyMatch: MatchState = {
      ...makeMatch(game),
      mode: 'single',
      difficulty: 'medium',
    };
    initializeMatchMock.mockReturnValue(dailyMatch);

    renderHook(() => useGameController(
      'easy', 'quick', true, true, undefined, 'off', 'standard', 'auto', 'default',
      undefined, undefined, true,
    ));
    act(() => { vi.advanceTimersByTime(0); });

    expect(initializeMatchMock).toHaveBeenCalled();
    for (const call of initializeMatchMock.mock.calls) {
      const opts = call[0] as Record<string, unknown>;
      expect(opts.seed).toBe('daily-2026-06-11');
      expect(opts.mode).toBe('single');
      expect(opts.difficulty).toBe('medium');
    }
  });
});

describe('leave confirmation', () => {
  it('writes the current hand before the pending autosave runs', () => {
    const game = makeGame();
    game.players[0].hand.reverse();
    initializeMatchMock.mockReturnValue(makeMatch(game));
    const { result } = renderHook(() => useGameController('easy', 'quick'));
    const read = () => JSON.parse(localStorage.getItem('mahjong_match_in_progress')!);
    act(() => result.current.sortHand());
    expect(read().game.players[0].hand[0].id).toBe('t2');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    try {
      expect(result.current.confirmLeave()).toBe(true);
      expect(confirm).toHaveBeenCalledWith(expect.stringContaining('resume from Play'));
      const saved = read();
      expect(saved.game.players[0].hand[0].id).toBe('t1');
      expect(saved.match.currentHand).toEqual(saved.game);
    } finally {
      confirm.mockRestore();
    }
  });

  it('does not replace today’s Daily Hand with a played hand from yesterday', () => {
    const game = makeGame({
      seed: 'daily-2026-06-10',
      actionLog: [{ type: 'DECLARE_KONG', playerId: HUMAN_ID, tileId: 't1' }],
    });
    initializeMatchMock.mockReturnValue(makeMatch(game));
    const { result } = renderHook(() => useGameController(
      'easy', 'quick', true, true, undefined, 'off', 'standard', 'auto', 'default',
      undefined, undefined, true,
    ));
    const key = 'mahjong_match_in_progress:daily';
    localStorage.setItem(key, 'today');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    try {
      expect(result.current.confirmLeave()).toBe(false);
      expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/can't resume/i));
      expect(localStorage.getItem(key)).toBe('today');
    } finally {
      confirm.mockRestore();
      localStorage.removeItem(key);
    }
  });
});

describe('saved-game resume', () => {
  function seedLocalStorage(
    matchOverrides: Partial<MatchState> = {},
    payloadOverrides: Record<string, unknown> = {},
  ) {
    const game = makeGame();
    const match = { ...makeMatch(game), ...matchOverrides };
    localStorage.setItem('mahjong_match_in_progress', JSON.stringify({
      match, game: match.currentHand, savedAt: new Date().toISOString(), version: 1,
      ...payloadOverrides,
    }));
    return { match, game };
  }

  it('resumes the same hand after a single blocked read on mount', () => {
    const { game } = seedLocalStorage();
    initializeMatchMock.mockReturnValue(makeMatch(makeGame({ id: 'fresh' })));
    const read = vi.spyOn(localStorage, 'getItem').mockImplementationOnce(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    try {
      const { result } = renderHook(() => useGameController('easy', 'quick'));
      expect(result.current.game?.id).toBe(game.id);
      expect(initializeMatchMock).not.toHaveBeenCalled();
    } finally {
      read.mockRestore();
    }
  });

  it('keeps the original save untouched while playing with blocked reads and working writes', () => {
    seedLocalStorage();
    const key = 'mahjong_match_in_progress';
    const before = localStorage.getItem(key);
    initializeMatchMock.mockReturnValue(makeMatch(makeGame({ id: 'fresh' })));
    const read = vi.spyOn(localStorage, 'getItem').mockImplementation(() => {
      throw new DOMException('Blocked', 'SecurityError');
    });
    try {
      const { result } = renderHook(() => useGameController('easy', 'quick'));
      expect(result.current.game?.id).toBe('fresh');
      expect(result.current.storageBlocked).toBe(true);
      act(() => result.current.sortHand());
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
      try {
        expect(result.current.confirmLeave()).toBe(false);
        expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/couldn't save/i));
      } finally {
        confirm.mockRestore();
      }
    } finally {
      read.mockRestore();
    }
    expect(localStorage.getItem(key)).toBe(before);
  });

  it.each([
    { seat: 1, isAI: undefined },
    { seat: 2, isAI: false },
    { seat: 3, isAI: 'false' },
  ])('resumes the backup and schedules a draw when seat $seat has a damaged AI flag', ({ seat, isAI }) => {
    const backup = makeGame({ currentPlayerIndex: seat, turnPhase: 'draw' });
    const players = backup.players.map((player, i) => i === seat ? { ...player, isAI } : player);
    seedLocalStorage({ currentHand: backup }, { game: { ...backup, id: 'damaged', players } });

    const { result } = renderHook(() => useGameController('easy', 'quick'));
    expect(result.current.game?.id).toBe(backup.id);
    const saved = JSON.parse(localStorage.getItem('mahjong_match_in_progress')!);
    expect(saved.game.players[seat].isAI).toBe(true);
    expect(saved.match.currentHand.players[seat].isAI).toBe(true);

    act(() => { vi.advanceTimersByTime(2000); });
    expect(applyActionMock).toHaveBeenCalledWith(expect.anything(), backup.players[seat].id, { type: 'DRAW' });
  });

  it('restores older seat IDs with their discards and history when the other copy is damaged', () => {
    const game = makeGame();
    game.players.forEach((player, i) => { player.id = `player-${i}`; });
    const discarded = makeTile('d1', 3);
    game.playerDiscards = { 'player-0': [discarded] };
    game.discardPile = [discarded];
    game.lastDiscardedBy = 'player-0';
    game.actionLog = [{ type: 'DISCARD', playerId: 'player-0', tileId: discarded.id }];
    game.turnHistory = [{ turnNumber: 1, action: PlayerAction.DISCARD, playerId: 'player-0', tile: discarded, timestamp: new Date() }];
    game.turnPhase = 'claim';
    game.claimablePlayers = ['player-1', 'player-2', 'player-3'];
    game.passedPlayers = ['player-2'];
    game.pendingClaims = [{ playerId: 'player-1', claimType: 'win', tiles: [] }];
    seedLocalStorage({
      humanPlayerId: 'player-0', currentHand: game,
      handResults: [{
        handNumber: 1, round: WindTile.EAST, dealerIndex: 0, winnerId: 'player-3',
        isSelfDrawn: false, scoringResult: null, scoreChanges: [-8, 0, 0, 8],
      }],
    }, { game: { players: [] } });

    const { result } = renderHook(() => useGameController('easy', 'quick'));
    const resumed = result.current.game!;
    expect(resumed.players.map(p => p.id)).toEqual([HUMAN_ID, 'ai_1', 'ai_2', 'ai_3']);
    expect(resumed.playerDiscards[HUMAN_ID]).toEqual([discarded]);
    expect(resumed.lastDiscardedBy).toBe(HUMAN_ID);
    expect(resumed.actionLog?.[0].playerId).toBe(HUMAN_ID);
    expect(resumed.turnHistory[0].playerId).toBe(HUMAN_ID);
    expect(resumed.claimablePlayers).toEqual(['ai_1', 'ai_2', 'ai_3']);
    expect(resumed.passedPlayers).toEqual(['ai_2']);
    expect(resumed.pendingClaims[0].playerId).toBe('ai_1');
    expect(result.current.match?.handResults[0].winnerId).toBe('ai_3');
    expect(result.current.match?.humanPlayerId).toBe(HUMAN_ID);
    expect(initializeMatchMock).not.toHaveBeenCalled();
  });

  // The board resumes the same way at either save version, and a presentation log
  // in the payload is inert to it — same resumed state, and nothing log-shaped
  // reaches the controller's surface.
  it.each([
    ['the previous save version', { version: 1 }],
    ['the current save version', { version: SAVE_VERSION }],
    ['a payload carrying a presentation log', {
      version: SAVE_VERSION,
      presentationLog: { version: 1, events: [{ kind: 'deal', seq: 0 }] },
    }],
  ])('resumes a saved match from %s without calling initializeMatch', (_label, payloadOverrides) => {
    const { match, game } = seedLocalStorage({}, payloadOverrides);
    // Normally initializeMatch returns a fresh match; it must NOT be called on resume.
    initializeMatchMock.mockReturnValue(match);

    const { result } = renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });

    expect(initializeMatchMock).not.toHaveBeenCalled();
    expect(result.current.match).not.toBeNull();
    expect(result.current.match?.mode).toBe('quick');
    expect(result.current.match?.handNumber).toBe(match.handNumber);
    expect(result.current.game?.id).toBe(game.id);
    expect(Object.keys(result.current)).not.toContain('presentationLog');
  });

  it('skips resume when parlourFloor is set and calls initializeMatch fresh', () => {
    const game = makeGame();
    const match = makeMatch(game);
    seedLocalStorage();
    initializeMatchMock.mockReturnValue(match);

    renderHook(() => useGameController(
      'easy', 'quick', true, true, undefined, 'off', 'standard', 'auto', 'default',
      undefined, 1,
    ));
    act(() => { vi.advanceTimersByTime(0); });

    expect(initializeMatchMock).toHaveBeenCalled();
  });

  it('does not deal twice when React replays the mount effects', () => {
    initializeMatchMock.mockReturnValue(makeMatch(makeGame()));
    renderHook(() => useGameController('easy', 'quick', false, false), { reactStrictMode: true });
    expect(initializeMatchMock).toHaveBeenCalledTimes(1);
  });

  it.each([HUMAN_ID, 'unknown'])('deals for the local player after a missing recap (saved ID %s)', humanPlayerId => {
    const { match } = seedLocalStorage({
      phase: 'betweenHands', currentHand: null, handNumber: 2, totalHandsPlayed: 1, humanPlayerId,
      playerScores: [620, 460, 460, 460],
    });
    const nextHand = makeGame({ id: 'next-hand' });
    startNextHandMock.mockImplementationOnce(saved => ({ ...saved, phase: 'playing', currentHand: nextHand }));

    const { result } = renderHook(() => useGameController('easy', 'quick'));
    expect(startNextHandMock).toHaveBeenCalledWith({ ...match, humanPlayerId: HUMAN_ID });
    expect(result.current.game?.id).toBe('next-hand');
    expect(result.current.match?.playerScores).toEqual([620, 460, 460, 460]);
    expect(advanceMatchMock).not.toHaveBeenCalled();
  });

  it('restores the latest hand score and payments from a Parlour save', () => {
    const game = makeGame({ phase: GamePhase.FINISHED });
    const scoringResult = {
      fans: [], totalFan: 3, basePoints: 8, totalPoints: 64, melds: [], pair: [],
      payment: { payments: [{ fromPlayerIndex: 1, toPlayerIndex: 0, amount: 64 }] },
    };
    const match = {
      ...makeMatch(game), phase: 'betweenHands', totalHandsPlayed: 1,
      handResults: [{
        handNumber: 1, round: WindTile.EAST, dealerIndex: 0, winnerId: HUMAN_ID,
        isSelfDrawn: false, scoringResult, scoreChanges: [64, -64, 0, 0],
      }],
    };
    localStorage.setItem('mahjong_match_in_progress:parlour-1', JSON.stringify({
      match, game, savedAt: new Date().toISOString(), version: SAVE_VERSION,
    }));
    const { result } = renderHook(() => useGameController(
      'easy', 'quick', true, true, undefined, 'off', 'standard', 'auto', 'default', undefined, 1,
    ));
    expect(result.current.match?.phase).toBe('betweenHands');
    expect(result.current.scoringResult).toEqual(scoringResult);
    expect(musicEngine.duck).not.toHaveBeenCalled();
  });

  it('skips resume when saved match is finished', () => {
    const game = makeGame();
    const match = makeMatch(game);
    seedLocalStorage({ phase: 'finished' });
    initializeMatchMock.mockReturnValue(match);

    const { } = renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });

    expect(initializeMatchMock).toHaveBeenCalled();
  });

  it('auto-saves after init: localStorage contains the current save version and non-null match', () => {
    const game = makeGame();
    const match = makeMatch(game);
    initializeMatchMock.mockReturnValue(match);

    renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });

    const raw = localStorage.getItem('mahjong_match_in_progress');
    expect(raw).not.toBeNull();
    const parsed = JSON.parse(raw!);
    expect(parsed.version).toBe(SAVE_VERSION);
    expect(parsed.match).not.toBeNull();
  });
});

describe('claim flow', () => {
  /**
   * @param humanEligible whether the human holds an unanswered legal claim.
   *   The window is simultaneous, so this — not `currentPlayerIndex` — is what
   *   decides whether the engine accepts a human PASS (see
   *   turnManager.canActInClaimWindow). `currentPlayerIndex` stays on the seat
   *   that will draw if every claim is declined.
   */
  function makeClaimGame(humanEligible = false) {
    return makeGame({
      turnPhase: 'claim',
      currentPlayerIndex: 1,
      lastDiscardedBy: 'ai1',
      lastDiscardedTile: makeTile('d1'),
      claimablePlayers: humanEligible ? [HUMAN_ID] : [],
    });
  }

  it('arms claimOptions and claimTimer when human has legal claims', () => {
    const claimGame = makeClaimGame();
    initializeMatchMock.mockReturnValue(makeMatch(claimGame));
    getAvailableClaimsMock.mockReturnValue([
      { claimType: 'pung', tilesFromHand: [], priority: 2 },
    ]);

    const { result } = renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });

    expect(result.current.claimOptions).toHaveLength(1);
    expect(result.current.claimTimer).toBe(10000);
  });

  it('auto-passes an eligible human who holds no legal claim', () => {
    // Regression: a save written before the claim window became simultaneous
    // admits every non-discarder, so the human can be eligible while holding
    // nothing to claim. Nothing arms claimOptions for them, so the countdown
    // never runs and no dependency changes — without an auto-pass here the
    // window waits forever and the hand is unrecoverable. `currentPlayerIndex`
    // is an AI seat throughout: it names the next drawer, never a claimant, so
    // it must not gate this.
    const claimGame = makeClaimGame(true);
    expect(claimGame.currentPlayerIndex).not.toBe(0);
    initializeMatchMock.mockReturnValue(makeMatch(claimGame));
    getAvailableClaimsMock.mockReturnValue([]); // no legal claim for the human
    applyActionMock.mockReturnValue(claimGame);

    renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });

    expect(passesByHuman().length).toBeGreaterThanOrEqual(1);
  });

  it('does not auto-pass a human who was never admitted to the window', () => {
    // The complement: not eligible means no answer is owed, so firing a PASS
    // would just spam the engine with rejected actions.
    const claimGame = makeClaimGame(false);
    initializeMatchMock.mockReturnValue(makeMatch(claimGame));
    getAvailableClaimsMock.mockReturnValue([]);
    applyActionMock.mockReturnValue(claimGame);

    renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });

    expect(passesByHuman()).toHaveLength(0);
  });

  it('claim timeout auto-passes exactly once after 11s', () => {
    const claimGame = makeClaimGame(true);
    initializeMatchMock.mockReturnValue(makeMatch(claimGame));
    getAvailableClaimsMock.mockReturnValue([
      { claimType: 'pung', tilesFromHand: [], priority: 2 },
    ]);
    // pass() calls applyAction; return the same PLAYING state to avoid triggering scoring
    applyActionMock.mockReturnValue(claimGame);

    const { result } = renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });

    expect(result.current.claimTimer).toBeGreaterThan(0);

    act(() => { vi.advanceTimersByTime(11_000); });

    expect(passesByHuman()).toHaveLength(1);
    expect(result.current.claimTimer).toBe(0);
  });

  it('expiry fires PASS exactly once even when ticks continue', () => {
    const claimGame = makeClaimGame(true);
    // After pass() the engine returns a state where human has already passed,
    // so the claim-detection effect cannot re-arm the timer.
    const postPassGame = makeGame({
      turnPhase: 'claim',
      currentPlayerIndex: 1,
      lastDiscardedBy: 'ai1',
      lastDiscardedTile: makeTile('d1'),
      passedPlayers: [HUMAN_ID],
    });
    initializeMatchMock.mockReturnValue(makeMatch(claimGame));
    getAvailableClaimsMock.mockReturnValue([
      { claimType: 'pung', tilesFromHand: [], priority: 2 },
    ]);
    // Return postPassGame on pass so the claim-detection effect sees human already passed.
    applyActionMock.mockReturnValue(postPassGame);

    const { result } = renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });

    expect(result.current.claimTimer).toBeGreaterThan(0);

    // Advance 3× the timeout to verify no duplicate fires.
    act(() => { vi.advanceTimersByTime(30_000); });

    expect(passesByHuman()).toHaveLength(1);
    expect(result.current.claimTimer).toBe(0);
  });

  it('no claim options when human already passed', () => {
    const claimGame = makeGame({
      turnPhase: 'claim',
      currentPlayerIndex: 1,
      lastDiscardedBy: 'ai1',
      lastDiscardedTile: makeTile('d1'),
      passedPlayers: [HUMAN_ID],
    });
    initializeMatchMock.mockReturnValue(makeMatch(claimGame));
    getAvailableClaimsMock.mockReturnValue([
      { claimType: 'pung', tilesFromHand: [], priority: 2 },
    ]);

    const { result } = renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });

    expect(result.current.claimOptions).toHaveLength(0);
    expect(result.current.claimTimer).toBe(0);
  });
});

describe('scoring and AI fallback', () => {
  it('scoring on win: sets scoringResult and calls advanceMatch', () => {
    const game = makeGame();
    const match = makeMatch(game);
    initializeMatchMock.mockReturnValue(match);

    const winningTile = makeTile('w1');
    const finishedGame: GameState = {
      ...game,
      phase: GamePhase.FINISHED,
      winnerId: HUMAN_ID,
      winningTile,
      isSelfDrawn: false,
    } as unknown as GameState;

    // pass() triggers applyAction which returns the FINISHED state
    applyActionMock.mockReturnValue(finishedGame);
    buildWinScoringContextMock.mockReturnValue({ discarderIndex: 1 });
    calculateScoreMock.mockReturnValue({ totalFan: 3, faans: [], handName: undefined });

    const { result } = renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });

    act(() => { result.current.pass(); });

    expect(advanceMatchMock).toHaveBeenCalled();
    expect(result.current.scoringResult).not.toBeNull();
    expect(result.current.scoringResult?.totalFan).toBe(3);
  });

  /**
   * The limit fanfare is reserved for limit hands. `handName` is set for any
   * hand carrying a 3-fan item, and is 'Chicken Hand' at zero fan, so gating on
   * it fired the fanfare for almost every win — only 1-2 fan hands were right.
   */
  function winWith(score: Record<string, unknown>) {
    const game = makeGame();
    initializeMatchMock.mockReturnValue(makeMatch(game));
    applyActionMock.mockReturnValue({
      ...game,
      phase: GamePhase.FINISHED,
      winnerId: HUMAN_ID,
      winningTile: makeTile('w1'),
      isSelfDrawn: false,
    } as unknown as GameState);
    buildWinScoringContextMock.mockReturnValue({ discarderIndex: 1 });
    calculateScoreMock.mockReturnValue(score);

    const { result } = renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });
    act(() => { result.current.pass(); });
  }

  it('lowers the music once for a match-ending win without a hand result screen', () => {
    advanceMatchMock.mockImplementationOnce(match => ({ ...match, phase: 'finished' }));
    winWith({ totalFan: 3, faans: [] });

    expect(musicEngine.duck).toHaveBeenCalledExactlyOnceWith(5000, 0.12);
    expect(soundManager.play).toHaveBeenCalledWith('win');
  });

  it('briefly lowers the music for a drawn hand', () => {
    const game = makeGame();
    initializeMatchMock.mockReturnValue(makeMatch(game));
    applyActionMock.mockReturnValue({ ...game, phase: GamePhase.FINISHED });
    advanceMatchMock.mockImplementationOnce(match => ({ ...match, phase: 'betweenHands' }));

    const { result } = renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });
    act(() => { result.current.pass(); });

    expect(musicEngine.duck).toHaveBeenCalledExactlyOnceWith(2500, 0.4);
  });

  it('plays the ordinary win sound for a named hand below the limit', () => {
    winWith({ totalFan: 3, faans: [], handName: 'All Pungs' });

    expect(soundManager.play).toHaveBeenCalledWith('win');
    expect(soundManager.play).not.toHaveBeenCalledWith('winLimitHand');
  });

  it('plays the ordinary win sound for a chicken hand', () => {
    // Zero fan names the hand 'Chicken Hand', which used to read as a limit.
    winWith({ totalFan: 0, faans: [], handName: 'Chicken Hand' });

    // Assert the sound it *should* make, not only the one it should not —
    // playing nothing at all would otherwise pass.
    expect(soundManager.play).toHaveBeenCalledWith('win');
    expect(soundManager.play).not.toHaveBeenCalledWith('winLimitHand');
  });

  it('plays the limit fanfare at the limit threshold', () => {
    winWith({ totalFan: 10, faans: [], handName: 'Thirteen Orphans' });

    expect(soundManager.play).toHaveBeenCalledWith('winLimitHand');
  });

  it('AI special-action fallback: discards a tile when DECLARE_WIN is rejected', () => {
    const aiHand = [makeTile('s1', 1), makeTile('s2', 2)];
    const [human, ai, ...others] = makeGame().players;
    const aiGame = makeGame({
      currentPlayerIndex: 1,
      turnPhase: 'discard',
      players: [
        { ...human, hand: [makeTile('t1', 1)] },
        { ...ai, hand: aiHand },
        ...others,
      ],
    });
    initializeMatchMock.mockReturnValue(makeMatch(aiGame));

    // AI returns a DECLARE_WIN — engine rejects it (returns null), fallback must DISCARD
    getAIDecisionMock.mockReturnValue({ action: { type: 'DECLARE_WIN' } });
    applyActionMock.mockImplementation(
      (_state: GameState, _pid: string, action: { type: string }) => {
        if (action.type === 'DECLARE_WIN') return null;
        // Return a valid state for any other action
        return { ...aiGame, turnPhase: 'claim' };
      },
    );

    renderHook(() => useGameController('easy', 'quick'));
    act(() => { vi.advanceTimersByTime(0); });

    act(() => { vi.advanceTimersByTime(2500); });

    const discardCalls = applyActionMock.mock.calls.filter(
      (c) => (c as [GameState, string, { type: string }])[1] === 'ai1' &&
              (c as [GameState, string, { type: string }])[2].type === 'DISCARD',
    );
    expect(discardCalls.length).toBeGreaterThanOrEqual(1);
  });
});
