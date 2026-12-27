import { describe, it, expect, vi } from 'vitest';
import { initializeGame, applyAction, getLegalClaims, buildWinScoringContext, GameOptions } from '../turnManager';
import { GamePhase, GameState, Player } from '@/models/GameState';
import { TileType, WindTile } from '@/models/Tile';
import { dot, bam, char, windTile, makePlayer, flowerTile } from './testHelpers';

const defaultOptions: GameOptions = {
  playerNames: ['Human', 'AI 1', 'AI 2', 'AI 3'],
  aiPlayers: [
    { index: 1, difficulty: 'easy' },
    { index: 2, difficulty: 'easy' },
    { index: 3, difficulty: 'easy' },
  ],
  humanPlayerId: 'human-1',
};

describe('initializeGame', () => {
  it('keys hands and discard piles by the supplied seat identities', () => {
    const seatIds = ['alice', 'bob', 'carol', 'dan'] as const;
    const state = initializeGame({ ...defaultOptions, seatIds });
    expect(state.players.map(p => p.id)).toEqual(seatIds);
    expect(state.playerDiscards).toEqual({ alice: [], bob: [], carol: [], dan: [] });
  });

  it('keeps the original solo identities when seat IDs are omitted', () => {
    const state = initializeGame(defaultOptions);
    const ids = ['human-1', 'ai_1', 'ai_2', 'ai_3'];
    expect(state.players.map(p => p.id)).toEqual(ids);
    expect(Object.keys(state.playerDiscards)).toEqual(ids);
  });

  it('creates a game in PLAYING phase', () => {
    const state = initializeGame(defaultOptions);
    expect(state.phase).toBe(GamePhase.PLAYING);
  });

  it('creates 4 players', () => {
    const state = initializeGame(defaultOptions);
    expect(state.players).toHaveLength(4);
  });

  it('deals 13 tiles to each player', () => {
    const state = initializeGame(defaultOptions);
    for (const player of state.players) {
      expect(player.hand.length).toBe(13);
    }
  });

  it('all tiles are accounted for (hands + wall + deadWall + flowers = 144)', () => {
    const state = initializeGame(defaultOptions);
    const handTiles = state.players.reduce((sum, p) => sum + p.hand.length, 0);
    const flowerTiles = state.players.reduce((sum, p) => sum + p.flowers.length, 0);
    const total = handTiles + flowerTiles + state.wall.length + state.deadWall.length;
    expect(total).toBe(144);
  });

  it('sets player 0 as the human player', () => {
    const state = initializeGame(defaultOptions);
    expect(state.players[0].id).toBe('human-1');
    expect(state.players[0].isAI).toBe(false);
  });

  it('sets AI players', () => {
    const state = initializeGame(defaultOptions);
    expect(state.players[1].isAI).toBe(true);
    expect(state.players[2].isAI).toBe(true);
    expect(state.players[3].isAI).toBe(true);
  });

  it('starts in draw turn phase', () => {
    const state = initializeGame(defaultOptions);
    expect(state.turnPhase).toBe('draw');
  });
});

describe('applyAction - DRAW', () => {
  it('draws a tile and transitions to discard phase', () => {
    const state = initializeGame(defaultOptions);
    const handSizeBefore = state.players[0].hand.length;
    const wallSizeBefore = state.wall.length;

    const newState = applyAction(state, 'human-1', { type: 'DRAW' });
    expect(newState).not.toBeNull();
    // Hand size may vary due to bonus tile handling, but turnPhase should be discard
    expect(newState!.turnPhase).toBe('discard');
    // Wall should shrink by at least 1
    expect(newState!.wall.length).toBeLessThan(wallSizeBefore);
  });

  it('returns null for wrong player', () => {
    const state = initializeGame(defaultOptions);
    const result = applyAction(state, 'ai_1', { type: 'DRAW' });
    expect(result).toBeNull();
  });

  it('returns null when not in draw phase', () => {
    const state = initializeGame(defaultOptions);
    const afterDraw = applyAction(state, 'human-1', { type: 'DRAW' });
    expect(afterDraw).not.toBeNull();
    // Now in discard phase, trying to draw again should fail
    const result = applyAction(afterDraw!, 'human-1', { type: 'DRAW' });
    expect(result).toBeNull();
  });
});

describe('applyAction - DISCARD', () => {
  it('discards a tile and reduces hand size', () => {
    const state = initializeGame(defaultOptions);
    const afterDraw = applyAction(state, 'human-1', { type: 'DRAW' });
    expect(afterDraw).not.toBeNull();

    const handBefore = afterDraw!.players[0].hand.length;
    const tileToDiscard = afterDraw!.players[0].hand[0];
    const afterDiscard = applyAction(afterDraw!, 'human-1', { type: 'DISCARD', tile: tileToDiscard });

    expect(afterDiscard).not.toBeNull();
    expect(afterDiscard!.players[0].hand.length).toBe(handBefore - 1);
    expect(afterDiscard!.discardPile).toContainEqual(tileToDiscard);
  });

  it('returns null when discarding a tile not in hand', () => {
    const state = initializeGame(defaultOptions);
    const afterDraw = applyAction(state, 'human-1', { type: 'DRAW' });
    // Try to discard a tile from another player's hand
    const otherTile = afterDraw!.players[1].hand[0];
    const result = applyAction(afterDraw!, 'human-1', { type: 'DISCARD', tile: otherTile });
    expect(result).toBeNull();
  });
});

describe('applyAction - DECLARE_WIN', () => {
  it('returns null when hand is not winning', () => {
    const state = initializeGame(defaultOptions);
    const afterDraw = applyAction(state, 'human-1', { type: 'DRAW' });
    // Extremely unlikely random hand is winning
    const result = applyAction(afterDraw!, 'human-1', { type: 'DECLARE_WIN' });
    // Should almost certainly be null (random hand)
    // We can't guarantee this test since hand is random, so just check it doesn't crash
    expect(result === null || result?.phase === GamePhase.FINISHED).toBe(true);
  });
});

describe('applyAction - edge cases', () => {
  it('returns null for finished game', () => {
    const state = initializeGame(defaultOptions);
    const finished = { ...state, phase: GamePhase.FINISHED };
    const result = applyAction(finished, 'human-1', { type: 'DRAW' });
    expect(result).toBeNull();
  });

  it('returns null for unknown player ID', () => {
    const state = initializeGame(defaultOptions);
    const result = applyAction(state, 'unknown-player', { type: 'DRAW' });
    expect(result).toBeNull();
  });
});

describe('applyAction - PASS', () => {
  it('returns null when not in claim phase', () => {
    const state = initializeGame(defaultOptions);
    const result = applyAction(state, 'human-1', { type: 'PASS' });
    expect(result).toBeNull();
  });
});

describe('claim phase - currentPlayerIndex tracking', () => {
  it('handleDiscard sets currentPlayerIndex to first claimer, not discarder', () => {
    // Build a discard-phase state where AI 1 (index 1) can pung a dot-5 discard
    const discardState: GameState = {
      id: 'test-claim',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'discard',
      currentPlayerIndex: 0,
      players: [
        makePlayer({
          id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(1,1), dot(2,1), dot(3,1), dot(4,1), dot(5,1), dot(6,1), dot(7,1),
                 dot(8,1), dot(9,1), bam(1,1), bam(2,1), bam(3,1), bam(4,1), bam(5,1)],
        }),
        makePlayer({
          id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          hand: [dot(5,2), dot(5,3), bam(1,2), bam(2,2), bam(3,2), bam(4,2),
                 bam(5,2), bam(6,1), bam(7,1), bam(8,1), bam(9,1), char(1,1), char(2,1)],
        }),
        makePlayer({
          id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: [char(1,2), char(2,2), char(3,1), char(4,1), char(5,1), char(6,1),
                 char(7,1), char(8,1), char(9,1), dot(1,2), dot(2,2), dot(3,2), dot(4,2)],
        }),
        makePlayer({
          id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [char(1,3), char(2,3), char(3,2), char(4,2), char(5,2), char(6,2),
                 char(7,2), char(8,2), char(9,2), dot(1,3), dot(2,3), dot(3,3), dot(4,3)],
        }),
      ],
      wall: Array.from({ length: 50 }, (_, i) => bam(1, 100 + i)),
      deadWall: Array.from({ length: 14 }, (_, i) => char(1, 100 + i)),
      discardPile: [],
      playerDiscards: { 'human-1': [], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: undefined,
      lastDiscardedBy: undefined,
      lastAction: undefined,
      pendingClaims: [],
      claimablePlayers: [],
      passedPlayers: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };

    const afterDiscard = applyAction(discardState, 'human-1', { type: 'DISCARD', tile: dot(5, 1) });
    expect(afterDiscard).not.toBeNull();
    expect(afterDiscard!.turnPhase).toBe('claim');
    // Critical: currentPlayerIndex must NOT be 0 (the discarder) — that causes deadlock
    expect(afterDiscard!.currentPlayerIndex).not.toBe(0);
    // Should be AI 1 (index 1) — first player in turn order who can claim
    expect(afterDiscard!.currentPlayerIndex).toBe(1);
  });
});

describe('claim phase - pass cycling', () => {
  it('a pass keeps the window open for the others and does not move the rotation', () => {
    // State: human discarded dot-5, AI 1 (index 1) is current claimer
    const discardedTile = dot(5, 1);
    const claimState: GameState = {
      id: 'test-pass',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'claim',
      currentPlayerIndex: 1, // AI 1's turn to decide
      players: [
        makePlayer({ id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(1,1), dot(2,1), dot(3,1), dot(4,1), dot(6,1), dot(7,1),
                 dot(8,1), dot(9,1), bam(1,1), bam(2,1), bam(3,1), bam(4,1), bam(5,1)] }),
        makePlayer({ id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          hand: [dot(5,2), dot(5,3), bam(1,2), bam(2,2), bam(3,2), bam(4,2),
                 bam(5,2), bam(6,1), bam(7,1), bam(8,1), bam(9,1), char(1,1), char(2,1)] }),
        makePlayer({ id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: [char(1,2), char(2,2), char(3,1), char(4,1), char(5,1), char(6,1),
                 char(7,1), char(8,1), char(9,1), dot(1,2), dot(2,2), dot(3,2), dot(4,2)] }),
        makePlayer({ id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [char(1,3), char(2,3), char(3,2), char(4,2), char(5,2), char(6,2),
                 char(7,2), char(8,2), char(9,2), dot(1,3), dot(2,3), dot(3,3), dot(4,3)] }),
      ],
      wall: Array.from({ length: 50 }, (_, i) => bam(1, 100 + i)),
      deadWall: Array.from({ length: 14 }, (_, i) => char(1, 100 + i)),
      discardPile: [discardedTile],
      playerDiscards: { 'human-1': [discardedTile], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: discardedTile,
      lastDiscardedBy: 'human-1',
      lastAction: undefined,
      pendingClaims: [],
      claimablePlayers: ['ai_1', 'ai_2', 'ai_3'],
      passedPlayers: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };

    // AI 1 passes — the window stays open for the remaining eligible players.
    // currentPlayerIndex must not move: during a claim window it names the seat
    // that will draw if every claim is declined, never a claimant.
    const afterPass = applyAction(claimState, 'ai_1', { type: 'PASS' });
    expect(afterPass).not.toBeNull();
    expect(afterPass!.turnPhase).toBe('claim');
    expect(afterPass!.currentPlayerIndex).toBe(claimState.currentPlayerIndex);
    expect(afterPass!.passedPlayers).toContain('ai_1');
    // Having answered, AI 1 cannot act again.
    expect(applyAction(afterPass!, 'ai_1', { type: 'PASS' })).toBeNull();
  });
});

describe('claim phase - all pass ends claim', () => {
  it('all non-discarder players passing ends claim phase and advances to draw', () => {
    const discardedTile = dot(5, 1);
    const claimState: GameState = {
      id: 'test-allpass',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'claim',
      currentPlayerIndex: 1,
      players: [
        makePlayer({ id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(1,1), dot(2,1), dot(3,1), dot(4,1), dot(6,1), dot(7,1),
                 dot(8,1), dot(9,1), bam(1,1), bam(2,1), bam(3,1), bam(4,1), bam(5,1)] }),
        makePlayer({ id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          hand: [dot(5,2), dot(5,3), bam(1,2), bam(2,2), bam(3,2), bam(4,2),
                 bam(5,2), bam(6,1), bam(7,1), bam(8,1), bam(9,1), char(1,1), char(2,1)] }),
        makePlayer({ id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: [char(1,2), char(2,2), char(3,1), char(4,1), char(5,1), char(6,1),
                 char(7,1), char(8,1), char(9,1), dot(1,2), dot(2,2), dot(3,2), dot(4,2)] }),
        makePlayer({ id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [char(1,3), char(2,3), char(3,2), char(4,2), char(5,2), char(6,2),
                 char(7,2), char(8,2), char(9,2), dot(1,3), dot(2,3), dot(3,3), dot(4,3)] }),
      ],
      wall: Array.from({ length: 50 }, (_, i) => bam(1, 100 + i)),
      deadWall: Array.from({ length: 14 }, (_, i) => char(1, 100 + i)),
      discardPile: [discardedTile],
      playerDiscards: { 'human-1': [discardedTile], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: discardedTile,
      lastDiscardedBy: 'human-1',
      lastAction: undefined,
      pendingClaims: [],
      claimablePlayers: ['ai_1', 'ai_2', 'ai_3'],
      passedPlayers: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };

    // Pass out of turn order — a simultaneous window accepts any order.
    let state = applyAction(claimState, 'ai_3', { type: 'PASS' })!;
    expect(state.turnPhase).toBe('claim');
    expect(state.currentPlayerIndex).toBe(claimState.currentPlayerIndex);

    state = applyAction(state, 'ai_1', { type: 'PASS' })!;
    expect(state.turnPhase).toBe('claim');
    expect(state.currentPlayerIndex).toBe(claimState.currentPlayerIndex);

    state = applyAction(state, 'ai_2', { type: 'PASS' })!;
    // After all pass, should advance to draw phase for next player after discarder
    expect(state.turnPhase).toBe('draw');
    expect(state.currentPlayerIndex).toBe(1);
  });
});

describe('claim phase - claim ends cycle', () => {
  it('a claim mid-cycle ends claim phase immediately', () => {
    const discardedTile = dot(5, 1);
    const claimState: GameState = {
      id: 'test-claim-mid',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'claim',
      currentPlayerIndex: 1,
      players: [
        makePlayer({ id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(1,1), dot(2,1), dot(3,1), dot(4,1), dot(6,1), dot(7,1),
                 dot(8,1), dot(9,1), bam(1,1), bam(2,1), bam(3,1), bam(4,1), bam(5,1)] }),
        makePlayer({ id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          hand: [dot(5,2), dot(5,3), bam(1,2), bam(2,2), bam(3,2), bam(4,2),
                 bam(5,2), bam(6,1), bam(7,1), bam(8,1), bam(9,1), char(1,1), char(2,1)] }),
        makePlayer({ id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: [char(1,2), char(2,2), char(3,1), char(4,1), char(5,1), char(6,1),
                 char(7,1), char(8,1), char(9,1), dot(1,2), dot(2,2), dot(3,2), dot(4,2)] }),
        makePlayer({ id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [char(1,3), char(2,3), char(3,2), char(4,2), char(5,2), char(6,2),
                 char(7,2), char(8,2), char(9,2), dot(1,3), dot(2,3), dot(3,3), dot(4,3)] }),
      ],
      wall: Array.from({ length: 50 }, (_, i) => bam(1, 100 + i)),
      deadWall: Array.from({ length: 14 }, (_, i) => char(1, 100 + i)),
      discardPile: [discardedTile],
      playerDiscards: { 'human-1': [discardedTile], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: discardedTile,
      lastDiscardedBy: 'human-1',
      lastAction: undefined,
      pendingClaims: [],
      claimablePlayers: ['ai_1', 'ai_2', 'ai_3'],
      passedPlayers: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };

    // AI 1 claims pung — claim is deferred until all players have acted
    let state2 = applyAction(claimState, 'ai_1', {
      type: 'CLAIM', claimType: 'pung', tilesFromHand: [dot(5, 2), dot(5, 3)],
    })!;
    // Claim is pending while the other eligible players still owe an answer.
    expect(state2.turnPhase).toBe('claim');
    expect(state2.currentPlayerIndex).toBe(claimState.currentPlayerIndex);

    // AI 2 and AI 3 pass
    state2 = applyAction(state2, 'ai_2', { type: 'PASS' })!;
    state2 = applyAction(state2, 'ai_3', { type: 'PASS' })!;

    // Now all have acted — pung claim should be resolved
    expect(state2.turnPhase).toBe('discard');
    expect(state2.currentPlayerIndex).toBe(1);

    // The claimed tile is in AI 1's meld now, so it must be gone from *both*
    // views of the discard pool. It used to leave `discardPile` only, so the
    // per-seat rows kept drawing it in the discarder's row while it also sat
    // in the meld, and the AI danger model kept counting it as unclaimed.
    expect(state2.discardPile.find(t => t.id === discardedTile.id)).toBeUndefined();
    expect(state2.playerDiscards['human-1'].find(t => t.id === discardedTile.id))
      .toBeUndefined();
    expect(state2.players[1].melds[0].tiles.map(t => t.id)).toContain(discardedTile.id);
  });
});

describe('claim phase - priority resolution', () => {
  it('higher priority claim wins over lower priority even when lower claims first', () => {
    // Human discards dot-5
    // AI 1 (index 1) can pung (priority 2)
    // AI 3 (index 3) can also pung (priority 2, but farther from discarder)
    // AI 2 (index 2) has a winning hand with dot-5 (priority 4 — should win)
    const discardedTile = dot(5, 1);

    // Build AI 2 a hand that wins with dot-5:
    // 1-2-3 dot, 4-5-6 dot, 7-8-9 dot, 1-2-3 bam + pair of char-1 = winning with dot-5 in chow
    // Actually simpler: give AI 2 a hand where adding dot-5 completes a win
    // 4 pungs + need dot-5 for the pair
    const ai2WinHand = [
      dot(1,4), dot(1,2), dot(1,3),   // pung of 1-dot
      bam(2,3), bam(2,4), bam(2,2),   // pung of 2-bamboo
      char(3,4), char(3,3), char(3,2), // pung of 3-char
      char(7,4), char(7,3), char(7,2), // pung of 7-char
      dot(5,4),                         // needs dot-5 for pair → win
    ];

    const claimState: GameState = {
      id: 'test-priority',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'claim',
      currentPlayerIndex: 1, // AI 1 gets first chance
      players: [
        makePlayer({ id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(6,1), dot(7,1), dot(8,1), dot(9,1), bam(1,1), bam(2,1),
                 bam(3,1), bam(4,1), bam(5,1), bam(6,1), bam(7,1), bam(8,1), bam(9,1)] }),
        makePlayer({ id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          hand: [dot(5,2), dot(5,3), char(1,1), char(2,1), char(3,1), char(4,1),
                 char(5,1), char(6,1), char(8,1), char(9,1), bam(1,2), bam(2,2), bam(3,2)] }),
        makePlayer({ id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: ai2WinHand }),
        makePlayer({ id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [char(1,3), char(2,3), char(3,3), char(4,2), char(5,2), char(6,2),
                 char(7,5), char(8,2), char(9,2), dot(1,5), dot(2,2), dot(3,2), dot(4,2)] }),
      ],
      wall: Array.from({ length: 50 }, (_, i) => bam(1, 100 + i)),
      deadWall: Array.from({ length: 14 }, (_, i) => char(1, 100 + i)),
      discardPile: [discardedTile],
      playerDiscards: { 'human-1': [discardedTile], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: discardedTile,
      lastDiscardedBy: 'human-1',
      lastAction: undefined,
      pendingClaims: [],
      claimablePlayers: ['ai_1', 'ai_2', 'ai_3'],
      passedPlayers: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };

    // AI 1 claims pung (lower priority)
    let state = applyAction(claimState, 'ai_1', {
      type: 'CLAIM', claimType: 'pung', tilesFromHand: [dot(5, 2), dot(5, 3)],
    })!;

    // AI 1's pung must NOT be applied yet — AI 2 has not answered, and the
    // winner is decided by priority once everyone eligible has acted.
    expect(state.turnPhase).toBe('claim');
    expect(state.currentPlayerIndex).toBe(claimState.currentPlayerIndex);

    // AI 2 claims win (higher priority)
    state = applyAction(state, 'ai_2', {
      type: 'CLAIM', claimType: 'win', tilesFromHand: [],
    })!;
    // Still in claim phase — AI 3 hasn't acted yet
    expect(state.turnPhase).toBe('claim');

    // AI 3 passes
    state = applyAction(state, 'ai_3', { type: 'PASS' })!;

    // Now all have acted — win should take priority over pung
    expect(state.phase).toBe(GamePhase.FINISHED);
    expect(state.winnerId).toBe('ai_2');
  });
});

describe('claim window - simultaneous semantics', () => {
  // Human discards dot-5. ai_1 can pung it, ai_2 can win on it, ai_3 can do
  // neither. See docs/adr/0003-simultaneous-claim-window.md.
  const discardedTile = dot(5, 1);

  const ai2WinHand = [
    dot(1,4), dot(1,2), dot(1,3),
    bam(2,3), bam(2,4), bam(2,2),
    char(3,4), char(3,3), char(3,2),
    char(7,4), char(7,3), char(7,2),
    dot(5,4),
  ];

  function claimWindow(claimablePlayers: string[]): GameState {
    return {
      id: 'test-simultaneous',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'claim',
      // The seat that draws if every claim is declined — never a claimant.
      currentPlayerIndex: 1,
      players: [
        makePlayer({ id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(6,1), dot(7,1), dot(8,1), dot(9,1), bam(1,1), bam(2,1),
                 bam(3,1), bam(4,1), bam(5,1), bam(6,1), bam(7,1), bam(8,1), bam(9,1)] }),
        makePlayer({ id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          hand: [dot(5,2), dot(5,3), char(1,1), char(2,1), char(3,1), char(4,1),
                 char(5,1), char(6,1), char(8,1), char(9,1), bam(1,2), bam(2,2), bam(3,2)] }),
        makePlayer({ id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: ai2WinHand }),
        makePlayer({ id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [char(1,3), char(2,3), char(3,3), char(4,2), char(5,2), char(6,2),
                 char(7,5), char(8,2), char(9,2), dot(1,5), dot(2,2), dot(3,2), dot(4,2)] }),
      ],
      wall: Array.from({ length: 50 }, (_, i) => bam(1, 100 + i)),
      deadWall: Array.from({ length: 14 }, (_, i) => char(1, 100 + i)),
      discardPile: [discardedTile],
      playerDiscards: { 'human-1': [discardedTile], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: discardedTile,
      lastDiscardedBy: 'human-1',
      lastAction: undefined,
      pendingClaims: [],
      claimablePlayers,
      passedPlayers: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };
  }

  const pung = { type: 'CLAIM' as const, claimType: 'pung' as const, tilesFromHand: [dot(5, 2), dot(5, 3)] };
  const win = { type: 'CLAIM' as const, claimType: 'win' as const, tilesFromHand: [] };

  it('resolves by priority, not by arrival order', () => {
    // The lower-priority pung arrives first and still loses to the win.
    const state = claimWindow(['ai_1', 'ai_2']);
    const pungFirst = applyAction(applyAction(state, 'ai_1', pung)!, 'ai_2', win)!;
    // ...and the same holds when the win arrives first.
    const winFirst = applyAction(applyAction(state, 'ai_2', win)!, 'ai_1', pung)!;

    for (const resolved of [pungFirst, winFirst]) {
      expect(resolved.phase).toBe(GamePhase.FINISHED);
      expect(resolved.winnerId).toBe('ai_2');
    }
  });

  it('rejects both CLAIM and PASS from a player who is not eligible', () => {
    const state = claimWindow(['ai_1']);
    expect(applyAction(state, 'ai_3', { type: 'PASS' })).toBeNull();
    expect(applyAction(state, 'ai_2', win)).toBeNull();
    expect(applyAction(state, 'human-1', { type: 'PASS' })).toBeNull();
  });

  it('rejects a second action from a player who has already claimed', () => {
    const state = claimWindow(['ai_1', 'ai_2']);
    const claimed = applyAction(state, 'ai_1', pung)!;
    expect(claimed.turnPhase).toBe('claim');
    expect(applyAction(claimed, 'ai_1', { type: 'PASS' })).toBeNull();
    expect(applyAction(claimed, 'ai_1', pung)).toBeNull();
  });

  it('resolves as soon as the sole eligible player acts, waiting for nobody else', () => {
    const state = claimWindow(['ai_1']);
    const claimed = applyAction(state, 'ai_1', pung)!;

    // ai_2 and ai_3 were never admitted, so the pung applies immediately.
    expect(claimed.turnPhase).toBe('discard');
    expect(claimed.currentPlayerIndex).toBe(1);
    expect(claimed.players[1].melds).toHaveLength(1);
    expect(claimed.players[1].melds[0].type).toBe('pung');
  });

  it('holds currentPlayerIndex still for the whole window', () => {
    const state = claimWindow(['ai_1', 'ai_2', 'ai_3']);
    let live = applyAction(state, 'ai_3', { type: 'PASS' })!;
    expect(live.currentPlayerIndex).toBe(state.currentPlayerIndex);
    live = applyAction(live, 'ai_1', pung)!;
    expect(live.currentPlayerIndex).toBe(state.currentPlayerIndex);
    expect(live.turnPhase).toBe('claim');
  });

  it('resolves a window that admits a player holding no legal claim', () => {
    // The shape a pre-upgrade save carries: `claimablePlayers` used to be every
    // non-discarder, so a seat can be admitted while holding nothing to claim.
    // Such a seat still owes an answer, and the window must not resolve without
    // it or hang waiting for a prompt that never arms.
    const state = claimWindow(['ai_1', 'ai_3']);
    expect(getLegalClaims(state, 3)).toEqual([]);

    // ai_1 claiming is not enough — ai_3 has not answered.
    const claimedFirst = applyAction(state, 'ai_1', pung)!;
    expect(claimedFirst.turnPhase).toBe('claim');

    const resolved = applyAction(claimedFirst, 'ai_3', { type: 'PASS' })!;
    expect(resolved.turnPhase).toBe('discard');
    expect(resolved.players[1].melds).toHaveLength(1);
  });

  it('admits only a win to a rob-the-kong window', () => {
    // A real rob-kong window admits only players who can actually rob (asserted
    // in 'robbing the kong' below). ai_1 is admitted here purely to prove the
    // rule itself: the tile is still in the declarer's hand, so it cannot be
    // melded — only won.
    const state = { ...claimWindow(['ai_1', 'ai_2']), isRobKongOpportunity: true };
    expect(applyAction(state, 'ai_1', pung)).toBeNull();

    const passed = applyAction(state, 'ai_1', { type: 'PASS' })!;
    const robbed = applyAction(passed, 'ai_2', win)!;
    expect(robbed.phase).toBe(GamePhase.FINISHED);
    expect(robbed.winnerId).toBe('ai_2');
  });
});

describe('robbing the kong', () => {
  it('allows another player to win when a player adds to an existing pung', () => {
    // AI 1 has an exposed pung of dot-5 and a dot-5 in hand to add
    // AI 2 has a tenpai hand that needs dot-5 to win
    const ai2TenpaiHand = [
      dot(1,4), dot(1,2), dot(1,3),   // pung
      bam(2,3), bam(2,4), bam(2,2),   // pung
      char(3,4), char(3,3), char(3,2), // pung
      char(7,4), char(7,3), char(7,2), // pung
      dot(5,4),                         // needs dot-5 for pair
    ];

    const kongState: GameState = {
      id: 'test-rob-kong',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'discard', // AI 1 just drew, about to declare kong
      currentPlayerIndex: 1,
      players: [
        makePlayer({ id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(6,1), dot(7,1), dot(8,1), dot(9,1), bam(1,1), bam(2,1),
                 bam(3,1), bam(4,1), bam(5,1), bam(6,1), bam(7,1), bam(8,1), bam(9,1)] }),
        makePlayer({ id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          hand: [dot(5,2), char(1,1), char(2,1), char(3,1), char(4,1), char(5,1),
                 char(6,1), char(8,1), char(9,1), bam(1,2), bam(2,2), bam(3,2), bam(4,2), bam(5,2)],
          melds: [{ tiles: [dot(5,1), dot(5,3), dot(5,5)], type: 'pung', isConcealed: false }],
        }),
        makePlayer({ id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: ai2TenpaiHand }),
        makePlayer({ id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [char(1,3), char(2,3), char(3,3), char(4,2), char(5,2), char(6,2),
                 char(7,5), char(8,2), char(9,2), dot(1,5), dot(2,2), dot(3,2), dot(4,2)] }),
      ],
      wall: Array.from({ length: 50 }, (_, i) => bam(1, 100 + i)),
      deadWall: Array.from({ length: 14 }, (_, i) => char(1, 100 + i)),
      discardPile: [],
      playerDiscards: { 'human-1': [], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: undefined,
      lastDiscardedBy: undefined,
      lastAction: undefined,
      pendingClaims: [],
      claimablePlayers: [],
      passedPlayers: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };

    // AI 1 declares kong (adds dot-5 to existing pung)
    const afterKong = applyAction(kongState, 'ai_1', { type: 'DECLARE_KONG', tile: dot(5, 2) });
    expect(afterKong).not.toBeNull();

    // Should enter claim phase for robbing the kong (not go straight to discard)
    expect(afterKong!.turnPhase).toBe('claim');
    expect(afterKong!.lastDiscardedTile).toBeDefined();

    // AI 2 can claim win (robbing the kong)
    const afterWin = applyAction(afterKong!, 'ai_2', {
      type: 'CLAIM', claimType: 'win', tilesFromHand: [],
    });
    // A rob-the-kong window is win-only, so ai_2 is the sole eligible claimant
    // and the win resolves the moment it is claimed. Nobody else is waited for.
    expect(afterWin).not.toBeNull();
    expect(afterWin!.phase).toBe(GamePhase.FINISHED);
    expect(afterWin!.winnerId).toBe('ai_2');

    // Players who could not rob were never admitted to the window.
    expect(afterKong!.claimablePlayers).toEqual(['ai_2']);
  });

  it('completes the kong if nobody robs it', () => {
    // AI 1 has an exposed pung of dot-5 and a dot-5 in hand to add
    // AI 2 has a NON-winning hand (cannot rob)
    const ai2TenpaiHand = [
      dot(1, 4), dot(1, 2), dot(1, 3),   // pung
      bam(2, 3), bam(2, 4), bam(2, 2),   // pung
      char(3, 4), char(3, 3), char(3, 2), // pung
      char(7, 4), char(7, 3), char(7, 2), // pung
      dot(5, 4),                         // needs dot-5 for pair
    ];

    const kongState: GameState = {
      id: 'test-unrobbed-kong',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'discard',
      currentPlayerIndex: 1,
      players: [
        makePlayer({ id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(6, 1), dot(7, 1), dot(8, 1), dot(9, 1), bam(1, 1), bam(2, 1),
                 bam(3, 1), bam(4, 1), bam(5, 1), bam(6, 1), bam(7, 1), bam(8, 1), bam(9, 1)] }),
        makePlayer({ id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          hand: [dot(5, 2), char(1, 1), char(2, 1), char(3, 1), char(4, 1), char(5, 1),
                 char(6, 1), char(8, 1), char(9, 1), bam(1, 2), bam(2, 2), bam(3, 2), bam(4, 2), bam(5, 2)],
          melds: [{ tiles: [dot(5, 1), dot(5, 3), dot(5, 5)], type: 'pung', isConcealed: false }],
        }),
        makePlayer({ id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: ai2TenpaiHand }),
        makePlayer({ id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [char(1, 3), char(2, 3), char(3, 3), char(4, 2), char(5, 2), char(6, 2),
                 char(7, 5), char(8, 2), char(9, 2), dot(1, 5), dot(2, 2), dot(3, 2), dot(4, 2)] }),
      ],
      wall: Array.from({ length: 50 }, (_, i) => bam(1, 200 + i)),
      deadWall: Array.from({ length: 14 }, (_, i) => char(1, 200 + i)),
      discardPile: [],
      playerDiscards: { 'human-1': [], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: undefined,
      lastDiscardedBy: undefined,
      lastAction: undefined,
      pendingClaims: [],
      claimablePlayers: [],
      passedPlayers: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };

    const ai1HandSizeBefore = kongState.players[1].hand.length;
    const ai1MeldsBefore = kongState.players[1].melds.length;
    const deadWallSizeBefore = kongState.deadWall.length;

    // AI 1 declares kong (adds dot-5 to existing pung)
    const afterKong = applyAction(kongState, 'ai_1', { type: 'DECLARE_KONG', tile: dot(5, 2) });
    expect(afterKong).not.toBeNull();

    // Should enter claim phase for potential robbery
    expect(afterKong!.turnPhase).toBe('claim');
    expect(afterKong!.isRobKongOpportunity).toBe(true);
    expect(afterKong!.lastDiscardedTile).toBeDefined();
    expect(afterKong!.lastDiscardedBy).toBe('ai_1');

    // No one can rob — all non-declarer players must pass
    let state = afterKong!;
    while (state.turnPhase === 'claim') {
      const p = state.players[state.currentPlayerIndex];
      state = applyAction(state, p.id, { type: 'PASS' })!;
    }

    // After all pass, kong should complete:
    expect(state.turnPhase).toBe('discard');
    expect(state.currentPlayerIndex).toBe(1);
    expect(state.players[1].hand.length).toBe(ai1HandSizeBefore);
    expect(state.players[1].melds.length).toBe(ai1MeldsBefore); // pung upgraded, not added
    expect(state.players[1].melds[0].type).toBe('kong');
    expect(state.players[1].melds[0].isConcealed).toBe(false);
    expect(state.players[1].melds[0].tiles.length).toBe(4);
    expect(state.deadWall.length).toBe(deadWallSizeBefore - 1);
    expect(state.isRobKongOpportunity).toBeFalsy();
  });
});

describe('handleFlowerDraw - iterative loop (no recursion)', () => {
  it('handles drawing a single bonus tile and replacing it from dead wall', () => {
    // DRAW takes from wall[0] which is a bonus tile; replacement comes from deadWall[0]
    const bonusTile = flowerTile('Plum', 1);
    const replacementTile = dot(1, 100);

    const state: GameState = {
      id: 'test-flower-draw',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'draw',
      currentPlayerIndex: 0,
      players: [
        makePlayer({ id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(2,1), dot(3,1), dot(4,1), dot(5,1), dot(6,1), dot(7,1),
                 dot(8,1), dot(9,1), bam(1,1), bam(2,1), bam(3,1), bam(4,1)] }),
        makePlayer({ id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          hand: [bam(5,1), bam(6,1), bam(7,1), bam(8,1), bam(9,1), char(1,1),
                 char(2,1), char(3,1), char(4,1), char(5,1), char(6,1), char(7,1), char(8,1)] }),
        makePlayer({ id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: [char(9,1), dot(1,2), dot(2,2), dot(3,2), dot(4,2), dot(5,2),
                 dot(6,2), dot(7,2), dot(8,2), dot(9,2), bam(1,2), bam(2,2), bam(3,2)] }),
        makePlayer({ id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [bam(4,2), bam(5,2), bam(6,2), bam(7,2), bam(8,2), bam(9,2),
                 char(1,2), char(2,2), char(3,2), char(4,2), char(5,2), char(6,2), char(7,2)] }),
      ],
      // Wall: bonus tile on top (drawn by DRAW), then normal tiles
      wall: [bonusTile, ...Array.from({ length: 48 }, (_, i) => bam(1, 200 + i))],
      // Dead wall: normal replacement on top (used by handleFlowerDraw)
      deadWall: [replacementTile, ...Array.from({ length: 13 }, (_, i) => char(1, 200 + i))],
      discardPile: [],
      playerDiscards: { 'human-1': [], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: undefined,
      lastDiscardedBy: undefined,
      lastAction: undefined,
      pendingClaims: [],
      claimablePlayers: [],
      passedPlayers: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };

    const afterDraw = applyAction(state, 'human-1', { type: 'DRAW' });
    expect(afterDraw).not.toBeNull();
    // The bonus tile should be moved to flowers, and the replacement added to hand
    expect(afterDraw!.players[0].flowers).toContainEqual(bonusTile);
    expect(afterDraw!.players[0].hand).toContainEqual(replacementTile);
    // Should remain in discard phase (replacement was non-bonus)
    expect(afterDraw!.turnPhase).toBe('discard');
  });

  it('handles multiple consecutive bonus tiles during draw without stack overflow', () => {
    // Pathological case: wall[0] is bonus, deadWall[0] is bonus, deadWall[1] is bonus,
    // deadWall[2] is normal. Tests iterative loop replaces what was recursive.
    const bonus1 = flowerTile('Plum', 1);
    const bonus2 = flowerTile('Orchid', 2);
    const bonus3 = flowerTile('Chrysanthemum', 3);
    const normalReplacement = dot(1, 100);

    const state: GameState = {
      id: 'test-chained-flowers',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'draw',
      currentPlayerIndex: 0,
      players: [
        makePlayer({ id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(2,1), dot(3,1), dot(4,1), dot(5,1), dot(6,1), dot(7,1),
                 dot(8,1), dot(9,1), bam(1,1), bam(2,1), bam(3,1), bam(4,1)] }),
        makePlayer({ id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          hand: [bam(5,1), bam(6,1), bam(7,1), bam(8,1), bam(9,1), char(1,1),
                 char(2,1), char(3,1), char(4,1), char(5,1), char(6,1), char(7,1), char(8,1)] }),
        makePlayer({ id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: [char(9,1), dot(1,2), dot(2,2), dot(3,2), dot(4,2), dot(5,2),
                 dot(6,2), dot(7,2), dot(8,2), dot(9,2), bam(1,2), bam(2,2), bam(3,2)] }),
        makePlayer({ id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [bam(4,2), bam(5,2), bam(6,2), bam(7,2), bam(8,2), bam(9,2),
                 char(1,2), char(2,2), char(3,2), char(4,2), char(5,2), char(6,2), char(7,2)] }),
      ],
      // Wall: first tile is bonus (drawn by handleDraw)
      wall: [bonus1, ...Array.from({ length: 47 }, (_, i) => bam(1, 200 + i))],
      // Dead wall: 3 bonus tiles on top, then normal replacement
      // handleFlowerDraw draws from dead wall first; 2 bonus, then normal
      deadWall: [bonus2, bonus3, normalReplacement, ...Array.from({ length: 11 }, (_, i) => char(1, 200 + i))],
      discardPile: [],
      playerDiscards: { 'human-1': [], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: undefined,
      lastDiscardedBy: undefined,
      lastAction: undefined,
      pendingClaims: [],
      claimablePlayers: [],
      passedPlayers: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };

    const afterDraw = applyAction(state, 'human-1', { type: 'DRAW' });
    expect(afterDraw).not.toBeNull();
    // All 3 bonus tiles should be in flowers (bonus1 from wall, bonus2+bonus3 from dead wall)
    expect(afterDraw!.players[0].flowers).toHaveLength(3);
    expect(afterDraw!.players[0].flowers).toContainEqual(bonus1);
    expect(afterDraw!.players[0].flowers).toContainEqual(bonus2);
    expect(afterDraw!.players[0].flowers).toContainEqual(bonus3);
    // The normal replacement should be in hand
    expect(afterDraw!.players[0].hand).toContainEqual(normalReplacement);
    expect(afterDraw!.turnPhase).toBe('discard');
  });

  it('handles bonus tile draw with replacement from wall when dead wall is empty', () => {
    // When dead wall is empty, handleFlowerDraw falls back to wall for replacements.
    // Also tests that the bonus tile on top of wall triggers handleFlowerDraw.
    const bonusTile = flowerTile('Plum', 1);
    const replacementTile = dot(1, 100);

    const state: GameState = {
      id: 'test-flower-wall-replacement',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'draw',
      currentPlayerIndex: 0,
      players: [
        makePlayer({ id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(2,1), dot(3,1), dot(4,1), dot(5,1), dot(6,1), dot(7,1),
                 dot(8,1), dot(9,1), bam(1,1), bam(2,1), bam(3,1), bam(4,1)] }),
        makePlayer({ id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          hand: [bam(5,1), bam(6,1), bam(7,1), bam(8,1), bam(9,1), char(1,1),
                 char(2,1), char(3,1), char(4,1), char(5,1), char(6,1), char(7,1), char(8,1)] }),
        makePlayer({ id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: [char(9,1), dot(1,2), dot(2,2), dot(3,2), dot(4,2), dot(5,2),
                 dot(6,2), dot(7,2), dot(8,2), dot(9,2), bam(1,2), bam(2,2), bam(3,2)] }),
        makePlayer({ id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [bam(4,2), bam(5,2), bam(6,2), bam(7,2), bam(8,2), bam(9,2),
                 char(1,2), char(2,2), char(3,2), char(4,2), char(5,2), char(6,2), char(7,2)] }),
      ],
      // Wall: bonus on top (drawn), then replacement
      wall: [bonusTile, replacementTile, ...Array.from({ length: 47 }, (_, i) => bam(1, 200 + i))],
      // Empty dead wall forces handleFlowerDraw to draw from wall
      deadWall: [],
      discardPile: [],
      playerDiscards: { 'human-1': [], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: undefined,
      lastDiscardedBy: undefined,
      lastAction: undefined,
      pendingClaims: [],
      claimablePlayers: [],
      passedPlayers: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };

    const afterDraw = applyAction(state, 'human-1', { type: 'DRAW' });
    expect(afterDraw).not.toBeNull();
    // The bonus tile should be in flowers
    expect(afterDraw!.players[0].flowers).toContainEqual(bonusTile);
    // The replacement from wall should be in hand
    expect(afterDraw!.players[0].hand).toContainEqual(replacementTile);
    expect(afterDraw!.turnPhase).toBe('discard');
  });
});

describe('handleFlowers - initial deal flower processing', () => {
  it('handles initial flowers with chained bonus replacements', () => {
    // Test that handleFlowers during game init handles consecutive bonus tiles
    // by creating a game with manipulated state that forces chained flowers.
    // We'll use initializeGame and verify the invariants.
    const state = initializeGame(defaultOptions);

    // Basic invariant: all 144 tiles accounted for
    const handTiles = state.players.reduce((sum, p) => sum + p.hand.length, 0);
    const flowerTiles = state.players.reduce((sum, p) => sum + p.flowers.length, 0);
    const total = handTiles + flowerTiles + state.wall.length + state.deadWall.length;
    expect(total).toBe(144);

    // Each hand should still be 13 tiles (hand + flowers = 13 original deal + bonus draws consumed from wall)
    for (const player of state.players) {
      expect(player.hand.length + player.flowers.length).toBeGreaterThanOrEqual(13);
    }
  });
});

describe('kong on wall exhaustion', () => {
  // Helper: build a minimal state where playerIndex 1 is in discard phase
  // with 4 identical tiles in hand (concealed kong possible) and empty walls.
  function makeConcealedKongExhaustedState(): GameState {
    return {
      id: 'test-kong-exhaust',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'discard',
      currentPlayerIndex: 1,
      players: [
        makePlayer({ id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(1,1), dot(2,1), dot(3,1), dot(4,1), dot(6,1), dot(7,1),
                 dot(8,1), dot(9,1), bam(1,1), bam(2,1), bam(3,1), bam(4,1), bam(5,1)] }),
        makePlayer({ id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          // 4 identical dot-5 tiles for concealed kong + other tiles
          hand: [dot(5,1), dot(5,2), dot(5,3), dot(5,4), char(1,1), char(2,1),
                 char(3,1), char(4,1), char(5,1), char(6,1), char(8,1), char(9,1)] }),
        makePlayer({ id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: [char(1,2), char(2,2), char(3,2), char(4,2), char(5,2), char(6,2),
                 char(7,2), char(8,2), char(9,2), dot(1,2), dot(2,2), dot(3,2), dot(4,2)] }),
        makePlayer({ id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [char(1,3), char(2,3), char(3,3), char(4,3), char(5,3), char(6,3),
                 char(7,3), char(8,3), char(9,3), dot(1,4), dot(2,3), dot(3,3), dot(4,3)] }),
      ],
      wall: [], // Exhausted!
      deadWall: [], // Exhausted!
      discardPile: [],
      playerDiscards: { 'human-1': [], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: undefined,
      lastDiscardedBy: undefined,
      lastAction: undefined,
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

  it('concealed kong on exhausted wall transitions to FINISHED (draw game) instead of returning null', () => {
    const state = makeConcealedKongExhaustedState();
    const handSizeBefore = state.players[1].hand.length;
    const meldsBefore = state.players[1].melds.length;

    // Previously this returned null — now it should return a FINISHED state
    const result = applyAction(state, 'ai_1', { type: 'DECLARE_KONG', tile: dot(5, 1) });
    expect(result).not.toBeNull();
    expect(result!.phase).toBe(GamePhase.FINISHED);

    // The kong meld should be applied (tiles moved from hand to meld)
    expect(result!.players[1].melds.length).toBe(meldsBefore + 1);
    expect(result!.players[1].melds[meldsBefore].type).toBe('kong');
    expect(result!.players[1].melds[meldsBefore].isConcealed).toBe(true);
    expect(result!.players[1].hand.length).toBe(handSizeBefore - 4);

    // Draw result should be present
    expect(result!.drawResult).toBeDefined();
    expect(result!.drawResult!.reason).toBe('wallExhausted');
  });

  it('add-to-pung kong on exhausted wall transitions to FINISHED (draw game)', () => {
    // AI 1 has an exposed pung of dot-5 and one more dot-5 in hand
    const state: GameState = {
      id: 'test-kong-pung-exhaust',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'discard',
      currentPlayerIndex: 1,
      players: [
        makePlayer({ id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(1,1), dot(2,1), dot(3,1), dot(4,1), dot(6,1), dot(7,1),
                 dot(8,1), dot(9,1), bam(1,1), bam(2,1), bam(3,1), bam(4,1), bam(5,1)] }),
        makePlayer({ id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          hand: [dot(5,4), char(1,1), char(2,1), char(3,1), char(4,1), char(5,1),
                 char(6,1), char(8,1), char(9,1), bam(1,2), bam(2,2), bam(3,2), bam(4,2), bam(5,2)],
          melds: [{ tiles: [dot(5,1), dot(5,2), dot(5,3)], type: 'pung', isConcealed: false }],
        }),
        makePlayer({ id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: [char(1,2), char(2,2), char(3,2), char(4,2), char(5,2), char(6,2),
                 char(7,2), char(8,2), char(9,2), dot(1,2), dot(2,2), dot(3,2), dot(4,2)] }),
        makePlayer({ id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [char(1,3), char(2,3), char(3,3), char(4,3), char(5,3), char(6,3),
                 char(7,3), char(8,3), char(9,3), dot(1,4), dot(2,3), dot(3,3), dot(4,3)] }),
      ],
      wall: [], // Exhausted!
      deadWall: [], // Exhausted!
      discardPile: [],
      playerDiscards: { 'human-1': [], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: undefined,
      lastDiscardedBy: undefined,
      lastAction: undefined,
      pendingClaims: [],
      claimablePlayers: [],
      passedPlayers: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };

    // AI 1 adds dot-5 to its pung making it a kong
    const result = applyAction(state, 'ai_1', { type: 'DECLARE_KONG', tile: dot(5, 4) });
    expect(result).not.toBeNull();
    expect(result!.phase).toBe(GamePhase.FINISHED);

    // Kong should be applied: pung upgraded to kong
    expect(result!.players[1].melds[0].type).toBe('kong');
    expect(result!.players[1].melds[0].tiles.length).toBe(4);
    expect(result!.players[1].hand.length).toBe(state.players[1].hand.length - 1);

    // Draw result present
    expect(result!.drawResult).toBeDefined();
    expect(result!.drawResult!.reason).toBe('wallExhausted');
  });

  it('claimed kong on exhausted wall transitions to FINISHED (draw game)', () => {
    // This tests the claim-path kong in resolveAndApplyClaim.
    // When a player claims a kong from a discard but both walls are empty,
    // the game should end as a draw, not leave the player stuck in discard phase.
    const discardedTile = dot(5, 1);

    const state: GameState = {
      id: 'test-claimed-kong-exhaust',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'claim',
      currentPlayerIndex: 1,
      players: [
        makePlayer({ id: 'human-1', name: 'Human', isAI: false, seatWind: WindTile.EAST,
          hand: [dot(6,1), dot(7,1), dot(8,1), dot(9,1), bam(1,1), bam(2,1),
                 bam(3,1), bam(4,1), bam(5,1), bam(6,1), bam(7,1), bam(8,1), bam(9,1)] }),
        makePlayer({ id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
          // Hand has 3 matching dot-5 tiles to kong the discarded dot-5
          hand: [dot(5,2), dot(5,3), dot(5,4), char(1,1), char(2,1), char(3,1),
                 char(4,1), char(5,1), char(6,1), char(8,1), char(9,1), bam(1,2), bam(2,2)] }),
        makePlayer({ id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
          hand: [char(1,2), char(2,2), char(3,2), char(4,2), char(5,2), char(6,2),
                 char(7,2), char(8,2), char(9,2), dot(1,2), dot(2,2), dot(3,2), dot(4,2)] }),
        makePlayer({ id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
          hand: [char(1,3), char(2,3), char(3,3), char(4,3), char(5,3), char(6,3),
                 char(7,3), char(8,3), char(9,3), dot(1,4), dot(2,3), dot(3,3), dot(4,3)] }),
      ],
      wall: [], // Exhausted!
      deadWall: [], // Exhausted!
      discardPile: [discardedTile],
      playerDiscards: { 'human-1': [discardedTile], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
      lastDiscardedTile: discardedTile,
      lastDiscardedBy: 'human-1',
      lastAction: undefined,
      pendingClaims: [],
      claimablePlayers: ['ai_1', 'ai_2', 'ai_3'],
      passedPlayers: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };

    // AI 1 claims kong on the discarded tile
    let result = applyAction(state, 'ai_1', {
      type: 'CLAIM', claimType: 'kong', tilesFromHand: [dot(5,2), dot(5,3), dot(5,4)],
    });
    expect(result).not.toBeNull();

    // The claim is pending; other players need to act
    // Advance claim phase: AI 2 and AI 3 pass
    result = applyAction(result!, 'ai_2', { type: 'PASS' });
    expect(result).not.toBeNull();
    result = applyAction(result!, 'ai_3', { type: 'PASS' });

    // After all act, the kong resolves but wall is empty — should be FINISHED
    expect(result).not.toBeNull();
    expect(result!.phase).toBe(GamePhase.FINISHED);

    // Kong meld should be applied
    const ai1 = result!.players[1];
    const kongMeld = ai1.melds.find(m => m.type === 'kong');
    expect(kongMeld).toBeDefined();
    expect(kongMeld!.tiles.length).toBe(4);

    // Draw result present
    expect(result!.drawResult).toBeDefined();
    expect(result!.drawResult!.reason).toBe('wallExhausted');
  });
});

describe('Earthly Hand survives claim resolution', () => {
  // A non-dealer winning on the dealer's very first discard, before anything
  // else has happened, is an Earthly Hand — a 13-fan limit hand.
  //
  // `isEarthlyWin` tests the size of the discard pool, and that pool is read at
  // two different moments: the min-faan legality gate runs before the claim
  // resolves (the dealer's tile is still there), final scoring runs after, once
  // the claimed tile has been taken off the table. Testing for exactly one
  // discard let the gate admit the hand as a limit hand and then scoring pay it
  // as an ordinary win.
  const winningTile = dot(5, 1);

  const claimState: GameState = {
    id: 'test-earthly',
    variant: 'Hong Kong Mahjong',
    phase: GamePhase.PLAYING,
    turnPhase: 'claim',
    currentPlayerIndex: 1,
    players: [
      makePlayer({
        id: 'human-1', name: 'Dealer', isAI: false, seatWind: WindTile.EAST, isDealer: true,
        hand: [dot(6,1), dot(7,1), dot(8,1), dot(9,1), bam(1,1), bam(2,1),
               bam(3,1), bam(4,1), bam(5,1), bam(6,1), bam(7,1), bam(8,1)],
      }),
      makePlayer({
        id: 'ai_1', name: 'AI 1', isAI: true, seatWind: WindTile.SOUTH,
        hand: [char(1,1), char(2,1), char(3,1), char(4,1), char(5,1), char(6,1),
               char(8,1), char(9,1), bam(1,2), bam(2,2), bam(3,2), bam(4,2), bam(5,2)],
      }),
      makePlayer({
        id: 'ai_2', name: 'AI 2', isAI: true, seatWind: WindTile.WEST,
        hand: [
          dot(1,4), dot(1,2), dot(1,3),
          bam(2,3), bam(2,4), bam(2,2),
          char(3,4), char(3,3), char(3,2),
          char(7,4), char(7,3), char(7,2),
          dot(5,4),
        ],
      }),
      makePlayer({
        id: 'ai_3', name: 'AI 3', isAI: true, seatWind: WindTile.NORTH,
        hand: [char(1,3), char(2,3), char(3,5), char(4,2), char(5,2), char(6,2),
               char(7,5), char(8,2), char(9,2), dot(1,5), dot(2,2), dot(3,2), dot(4,2)],
      }),
    ],
    wall: Array.from({ length: 50 }, (_, i) => bam(1, 100 + i)),
    deadWall: Array.from({ length: 14 }, (_, i) => char(1, 100 + i)),
    discardPile: [winningTile],
    playerDiscards: { 'human-1': [winningTile], 'ai_1': [], 'ai_2': [], 'ai_3': [] },
    lastDiscardedTile: winningTile,
    lastDiscardedBy: 'human-1',
    lastAction: undefined,
    pendingClaims: [],
    claimablePlayers: ['ai_2'],
    passedPlayers: [],
    prevailingWind: WindTile.EAST,
    finalScores: {},
    createdAt: new Date(),
    turnHistory: [],
    turnTimeLimit: 20,
  };

  it('opens a win claim on the dealer’s first discard for a hand otherwise below 3 faan', () => {
    const state = initializeGame({ ...defaultOptions, seed: 'test-earthly', minFaan: 3 });
    const north = windTile(WindTile.NORTH, 1);
    state.players[1].hand = [
      dot(1), dot(2), dot(3), dot(4), dot(5), dot(6),
      bam(1, 2), bam(2), bam(3), char(7, 2), char(8, 3), char(9), windTile(WindTile.NORTH, 2),
    ];
    state.players[1].flowers = [flowerTile('Plum', 1)];

    const drawn = applyAction(state, 'human-1', { type: 'DRAW' })!;
    const discarded = applyAction(drawn, 'human-1', { type: 'DISCARD', tile: north })!;
    expect(discarded.claimablePlayers).toEqual(['ai_1']);

    const finished = applyAction(discarded, 'ai_1', {
      type: 'CLAIM', claimType: 'win', tilesFromHand: [],
    })!;
    expect(finished.winnerId).toBe('ai_1');
    expect(buildWinScoringContext(finished)?.isEarthly).toBe(true);
  });

  it('still scores as Earthly after the claimed tile leaves the pool', () => {
    const finished = applyAction(claimState, 'ai_2', {
      type: 'CLAIM', claimType: 'win', tilesFromHand: [],
    })!;

    expect(finished.phase).toBe(GamePhase.FINISHED);
    expect(finished.winnerId).toBe('ai_2');
    // The tile is off the table now — which is exactly what used to break this.
    expect(finished.playerDiscards['human-1']).toHaveLength(0);

    const ctx = buildWinScoringContext(finished);
    expect(ctx?.isEarthly).toBe(true);
  });
});
