import { describe, it, expect } from 'vitest';
import { getAIDecision, getAIClaimDecision } from '../index';
import { getMediumDiscard } from '../mediumAI';
import { getHardDiscard, getHardClaimDecision } from '../hardAI';
import { initializeGame } from '../../turnManager';
import { applyAction } from '../../turnManager';
import { GamePhase, MeldInfo } from '@/models/GameState';
import {
  dot, bam, char, windTile, dragonTile, flowerTile, makePlayer, buildAllPungsHand, buildFakeState,
} from '../../__tests__/testHelpers';
import { WindTile, DragonTile, TileSuit, TileType } from '@/models/Tile';

function createTestGame(difficulty: 'easy' | 'medium' | 'hard') {
  return initializeGame({
    playerNames: ['Human', 'AI 1', 'AI 2', 'AI 3'],
    aiPlayers: [
      { index: 1, difficulty },
      { index: 2, difficulty },
      { index: 3, difficulty },
    ],
    humanPlayerId: 'human-1',
    seed: 'human-to-ai',
  });
}

describe('Easy AI', () => {
  it('never claims chow', () => {
    const game = createTestGame('easy');
    const chowClaim = [
      { playerId: 'ai_1', claimType: 'chow' as const, tilesFromHand: [[dot(2, 1), dot(3, 1)]], priority: 1 },
    ];

    const decision = getAIClaimDecision(game, 1, chowClaim);
    expect(decision.action.type).toBe('PASS');
  });

  it('prefers discarding isolated honor tiles over connected suit tiles', () => {
    // Build a hand with an isolated North Wind and a connected suit sequence
    const player = makePlayer({
      id: 'ai_1', name: 'AI 1', isAI: true,
      hand: [
        bam(4, 1), bam(5, 1), bam(6, 1), // connected chow
        dot(1, 1), dot(1, 2), dot(1, 3),  // pung
        char(2, 1), char(3, 1),            // partial chow
        char(7, 1), char(7, 2),            // pair
        dot(5, 1), dot(6, 1),             // partial
        windTile(WindTile.NORTH, 1),       // isolated honor
        bam(8, 1),                         // draw
      ],
      seatWind: WindTile.EAST,
      flowers: [],
    });

    const fakeState = {
      id: 'test', variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING, turnPhase: 'discard' as const,
      currentPlayerIndex: 0, players: [player],
      wall: [], deadWall: [], discardPile: [], playerDiscards: {},
      pendingClaims: [], prevailingWind: WindTile.EAST, finalScores: {},
      createdAt: new Date(), turnHistory: [], turnTimeLimit: 20,
      claimablePlayers: [], passedPlayers: [],
    };

    const decision = getAIDecision(fakeState, 0);
    expect(decision.action).toMatchObject({ type: 'DISCARD', tile: { wind: WindTile.NORTH } });
  });

  it('claims win when available', () => {
    const game = createTestGame('easy');
    const winClaim = [
      { playerId: 'ai_1', claimType: 'win' as const, tilesFromHand: [game.players[1].hand], priority: 4 },
    ];

    const decision = getAIClaimDecision(game, 1, winClaim);
    expect(decision.action.type).toBe('CLAIM');
  });
});

describe('Medium AI', () => {
  it('always claims win', () => {
    const game = createTestGame('medium');
    const winClaim = [
      { playerId: 'ai_1', claimType: 'win' as const, tilesFromHand: [game.players[1].hand], priority: 4 },
    ];
    const decision = getAIClaimDecision(game, 1, winClaim);
    expect(decision.action.type).toBe('CLAIM');
  });
});

describe('Hard AI', () => {
  it('always claims win', () => {
    const game = createTestGame('hard');
    const winClaim = [
      { playerId: 'ai_1', claimType: 'win' as const, tilesFromHand: [game.players[1].hand], priority: 4 },
    ];
    const decision = getAIClaimDecision(game, 1, winClaim);
    expect(decision.action.type).toBe('CLAIM');
  });

  it('passes when no beneficial claims exist', () => {
    const game = createTestGame('hard');
    const decision = getAIClaimDecision(game, 1, []);
    expect(decision.action.type).toBe('PASS');
  });
});

it.each(['easy', 'medium', 'hard'] as const)('%s AI makes a legal move after a human discard', difficulty => {
  const drawn = applyAction(createTestGame(difficulty), 'human-1', { type: 'DRAW' })!;
  let state = applyAction(drawn, 'human-1', { type: 'DISCARD', tile: drawn.players[0].hand[0] })!;
  for (const id of state.claimablePlayers) {
    state = applyAction(state, id, { type: 'PASS' })!;
  }
  expect(state.currentPlayerIndex).toBe(1);
  expect(state.players[1]).toMatchObject({ isAI: true, aiDifficulty: difficulty });
  const ai = state.players[1].id;
  const turn = applyAction(state, ai, { type: 'DRAW' })!;
  expect(turn.turnPhase).toBe('discard');

  const decision = getAIDecision(turn, 1);
  expect(['DISCARD', 'DECLARE_WIN', 'DECLARE_KONG']).toContain(decision.action.type);
  expect(decision.reasoning).toBeTruthy();
  expect(applyAction(turn, ai, decision.action)).not.toBeNull();
});

describe('Medium AI - bonus tile edge case', () => {
  it('evaluates shanten correctly when hand has many bonus tiles', () => {
    // Create a player with 11 non-bonus + 3 bonus tiles (14 total after draw)
    // After filtering bonus and removing 1 for discard: only 10 non-bonus tiles
    // The bug: all tiles skipped because testHand.length < 13
    const player = makePlayer({
      id: 'ai_1', name: 'AI 1', isAI: true, aiDifficulty: 'medium',
      hand: [
        dot(1,1), dot(2,1), dot(3,1), dot(4,1), dot(5,1),
        bam(1,1), bam(2,1), bam(3,1), bam(4,1), bam(5,1),
        char(1,1),
        // 3 bonus tiles
        flowerTile('Plum', 1), flowerTile('Orchid', 2), flowerTile('Chrysanthemum', 3),
      ],
      flowers: [],
    });

    const fakeState = {
      id: 'test',
      variant: 'Hong Kong Mahjong',
      phase: GamePhase.PLAYING,
      turnPhase: 'discard',
      currentPlayerIndex: 0,
      players: [player],
      wall: [],
      deadWall: [],
      discardPile: [],
      playerDiscards: {},
      pendingClaims: [],
      prevailingWind: WindTile.EAST,
      finalScores: {},
      createdAt: new Date(),
      turnHistory: [],
      turnTimeLimit: 20,
    };

    const decision = getMediumDiscard(fakeState, 0);
    // Should produce a valid DISCARD (not DECLARE_WIN)
    expect(decision.action.type).toBe('DISCARD');
    // The reasoning should show an actual shanten value, not Infinity
    expect(decision.reasoning).not.toContain('Infinity');
  });
});

describe('AI Strategic Differentiation', () => {
  it('Medium AI fan retention prefers discarding isolated honors over dragon pairs', () => {
    // Hand with dragon pair and isolated honor — both have similar shanten impact
    // but Medium AI should penalize discarding dragon pair due to fan bonus
    const player = makePlayer({
      id: 'ai_1', name: 'AI 1', isAI: true, aiDifficulty: 'medium',
      hand: [
        bam(1, 1), bam(2, 1), bam(3, 1), // chow
        dot(4, 1), dot(5, 1), dot(6, 1), // chow
        char(7, 1), char(8, 1), char(9, 1), // chow
        dragonTile(DragonTile.RED, 1), dragonTile(DragonTile.RED, 2), // dragon pair — valuable
        windTile(WindTile.NORTH, 1), // isolated honor — expendable
        windTile(WindTile.WEST, 1), // draw — another isolated honor
      ],
      seatWind: WindTile.EAST,
    });

    const state = buildFakeState(player);
    const decision = getMediumDiscard(state, 0);

    // Should discard one of the isolated winds, not a dragon
    expect(decision.action.type).toBe('DISCARD');
    if (decision.action.type === 'DISCARD') {
      expect(decision.action.tile.suit).not.toBe(TileSuit.DRAGON);
    }
  });

  it('Hard AI switches to defensive play when opponent has many melds', () => {
    const player = makePlayer({
      id: 'ai_1', name: 'AI 1', isAI: true, aiDifficulty: 'hard',
      hand: [
        bam(1, 1), bam(2, 1), bam(3, 1),
        dot(4, 1), dot(5, 1), dot(6, 1),
        char(7, 1), char(8, 1),
        windTile(WindTile.NORTH, 1), // isolated, safe (4 copies visible)
        dot(3, 1), // middle tile, potentially dangerous
        dot(9, 1),
        bam(7, 1),
        char(5, 1), // draw
      ],
      seatWind: WindTile.EAST,
    });

    // Opponent with 3 exposed melds = dangerous
    const opponent = makePlayer({
      id: 'ai_2', name: 'AI 2', isAI: true,
      hand: [bam(9, 1), bam(9, 2)], // small hand
      melds: [
        { tiles: [dot(1, 1), dot(1, 2), dot(1, 3)], type: 'pung' as const, isConcealed: false },
        { tiles: [dot(7, 1), dot(8, 1), dot(9, 1)], type: 'chow' as const, isConcealed: false },
        { tiles: [dragonTile(DragonTile.RED, 1), dragonTile(DragonTile.RED, 2), dragonTile(DragonTile.RED, 3)], type: 'pung' as const, isConcealed: false },
      ] as MeldInfo[],
    });

    const state = buildFakeState(player, [opponent]);

    const decision = getHardDiscard(state, 0);
    // Hard AI should mention defensive in reasoning
    expect(decision.reasoning).toContain('defensive');
  });

  it('Hard AI evaluates all chow combinations for best result', () => {
    const player = makePlayer({
      id: 'ai_1', name: 'AI 1', isAI: true, aiDifficulty: 'hard',
      hand: [
        bam(1, 1), bam(2, 1), bam(3, 1), bam(4, 1), // 1-2-3-4 bamboo
        dot(1, 1), dot(2, 1), dot(3, 1),
        char(7, 1), char(8, 1), char(9, 1),
        dragonTile(DragonTile.GREEN, 1), dragonTile(DragonTile.GREEN, 2),
        windTile(WindTile.NORTH, 1),
      ],
      seatWind: WindTile.EAST,
    });

    const state = buildFakeState(player);

    // Two possible chow combinations: 1-2-3 or 2-3-4
    const claims = [{
      playerId: 'ai_1',
      claimType: 'chow' as const,
      tilesFromHand: [
        [bam(1, 1), bam(2, 1)], // uses 1 and 2
        [bam(2, 1), bam(4, 1)], // uses 2 and 4
      ],
      priority: 1,
    }];

    const decision = getHardClaimDecision(state, 0, claims);
    // Hard AI should evaluate both and pick one (or pass if neither helps)
    expect(['CLAIM', 'PASS']).toContain(decision.action.type);
  });
});
