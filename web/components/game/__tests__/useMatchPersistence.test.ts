import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useMatchPersistence, MATCH_SAVE_DEBOUNCE_MS } from '../useMatchPersistence';
import { GamePhase, type GameState } from '@/models/GameState';
import type { MatchState } from '@/models/MatchState';
import { WindTile } from '@/models/Tile';

const mocks = vi.hoisted(() => ({
  saveGame: vi.fn(),
  clearSavedGame: vi.fn(),
}));

vi.mock('@/lib/matchStorage', () => ({
  saveGame: mocks.saveGame,
  clearSavedGame: mocks.clearSavedGame,
}));

function makeMatch(overrides: Partial<MatchState> = {}): MatchState {
  return {
    mode: 'quick',
    difficulty: 'easy',
    currentRound: WindTile.EAST,
    handNumber: 1,
    totalHandsPlayed: 0,
    initialDealerIndex: 0,
    currentDealerIndex: 0,
    initialDealerHasRotated: false,
    playerScores: [0, 0, 0, 0],
    startingScore: 0,
    handResults: [],
    currentHand: null,
    phase: 'playing',
    playerNames: ['You', 'A', 'B', 'C'],
    humanPlayerId: 'human-player',
    ...overrides,
  };
}

function makeGame(id = 'hand-1', wallLength = 70): GameState {
  return {
    id,
    variant: 'Hong Kong Mahjong',
    phase: GamePhase.PLAYING,
    turnPhase: 'discard',
    players: [],
    currentPlayerIndex: 0,
    wall: new Array(wallLength).fill(null) as never,
    deadWall: [],
    discardPile: [],
    playerDiscards: {},
    pendingClaims: [],
    claimablePlayers: [],
    passedPlayers: [],
    prevailingWind: WindTile.EAST,
    finalScores: {},
    createdAt: new Date(),
    turnHistory: [],
    turnTimeLimit: 20,
  };
}

describe('useMatchPersistence', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    mocks.saveGame.mockReset();
    mocks.clearSavedGame.mockReset();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('saves immediately on initial deal and coalesces rapid mid-hand updates', () => {
    const match = makeMatch();
    const { rerender } = renderHook(
      ({ m, g }) => useMatchPersistence(m, g, 'solo'),
      { initialProps: { m: match, g: makeGame('hand-1', 70) } },
    );

    // Leading save fires synchronously on hand start
    expect(mocks.saveGame).toHaveBeenCalledTimes(1);

    // Three rapid mid-hand turns inside the debounce window
    rerender({ m: match, g: makeGame('hand-1', 69) });
    rerender({ m: match, g: makeGame('hand-1', 68) });
    rerender({ m: match, g: makeGame('hand-1', 67) });

    // Still only 1 write so far
    expect(mocks.saveGame).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(MATCH_SAVE_DEBOUNCE_MS);
    });

    // Coalesced into a single trailing write with the latest state
    expect(mocks.saveGame).toHaveBeenCalledTimes(2);
    expect(mocks.saveGame.mock.calls[1][1].wall.length).toBe(67);
  });

  it('flushes pending writes immediately on pagehide', () => {
    const match = makeMatch();
    const { rerender } = renderHook(
      ({ m, g }) => useMatchPersistence(m, g, 'solo'),
      { initialProps: { m: match, g: makeGame('hand-1', 70) } },
    );
    expect(mocks.saveGame).toHaveBeenCalledTimes(1);

    rerender({ m: match, g: makeGame('hand-1', 66) });
    expect(mocks.saveGame).toHaveBeenCalledTimes(1);

    // Tab reload/close flushes immediately
    window.dispatchEvent(new Event('pagehide'));
    expect(mocks.saveGame).toHaveBeenCalledTimes(2);
  });

  it('cancels pending debounced saves when the match finishes', () => {
    const match = makeMatch();
    const { rerender } = renderHook(
      ({ m, g }) => useMatchPersistence(m, g, 'solo'),
      { initialProps: { m: match, g: makeGame('hand-1', 70) } },
    );
    expect(mocks.saveGame).toHaveBeenCalledTimes(1);

    // Queue a debounced mid-hand update, then finish before it fires
    rerender({ m: match, g: makeGame('hand-1', 66) });
    rerender({ m: makeMatch({ phase: 'finished' }), g: makeGame('hand-1', 65) });
    expect(mocks.clearSavedGame).toHaveBeenCalledWith('solo');

    act(() => {
      vi.advanceTimersByTime(MATCH_SAVE_DEBOUNCE_MS + 100);
    });

    // The cancelled timer must never recreate the cleared save
    expect(mocks.saveGame).toHaveBeenCalledTimes(1);
  });
});
