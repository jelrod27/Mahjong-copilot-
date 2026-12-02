import { describe, it, expect } from 'vitest';
import { initializeGame, applyAction, canActInClaimWindow } from '../turnManager';
import { getAIDecision, getAIClaimDecision } from '../ai';
import { getLegalClaims } from '../turnManager';
import { buildVisualReplay } from '../handReplay';
import { GamePhase } from '@/models/GameState';

describe('buildVisualReplay', () => {
  it('reconstructs turn-by-turn board frames matching the real engine progression', () => {
    let state = initializeGame({
      playerNames: ['You', 'Mei', 'Hana', 'Yuki'],
      aiPlayers: [
        { index: 1, difficulty: 'easy' },
        { index: 2, difficulty: 'medium' },
        { index: 3, difficulty: 'hard' },
      ],
      humanPlayerId: 'human-player',
      seed: 'visual-replay-test-1',
      minFaan: 1,
    });

    // Drive 40 legal engine transitions
    for (let step = 0; step < 40 && state.phase === GamePhase.PLAYING; step++) {
      if (state.turnPhase === 'claim') {
        const actor = state.players.find(p => canActInClaimWindow(state, p.id));
        if (!actor) break;
        const idx = state.players.indexOf(actor);
        const claims = getLegalClaims(state, idx);
        const decision = claims.length > 0 && actor.isAI
          ? getAIClaimDecision(state, idx, claims)
          : { action: { type: 'PASS' as const } };
        const next = applyAction(state, actor.id, decision.action);
        if (!next) break;
        state = next;
      } else {
        const idx = state.currentPlayerIndex;
        const actor = state.players[idx];
        const action = state.turnPhase === 'draw'
          ? { type: 'DRAW' as const }
          : getAIDecision(state, idx).action;
        const next = applyAction(state, actor.id, action);
        if (!next) break;
        state = next;
      }
    }

    const replay = buildVisualReplay(state, 'human-player');
    expect(replay).not.toBeNull();
    expect(replay!.frames.length).toBeGreaterThan(3);

    // First frame is the opening deal
    expect(replay!.frames[0].actionSummary).toBe('Opening deal');
    expect(replay!.frames[0].viewerHand.length).toBeGreaterThanOrEqual(13);

    // Final reconstructed frame matches the live human hand tile IDs
    const lastFrame = replay!.frames[replay!.frames.length - 1];
    expect(lastFrame.viewerHand.map(t => t.id)).toEqual(state.players[0].hand.map(t => t.id));
    expect(lastFrame.viewerMelds.length).toBe(state.players[0].melds.length);
  });

  it('returns null gracefully when seed or actionLog is absent (legacy saves)', () => {
    const state = initializeGame({
      playerNames: ['You', 'A', 'B', 'C'],
      aiPlayers: [{ index: 1, difficulty: 'easy' }, { index: 2, difficulty: 'easy' }, { index: 3, difficulty: 'easy' }],
      humanPlayerId: 'human-player',
      seed: 'legacy-check',
    });

    expect(buildVisualReplay({ ...state, actionLog: undefined }, 'human-player')).toBeNull();
    expect(buildVisualReplay({ ...state, seed: undefined }, 'human-player')).toBeNull();
  });

  it('preserves absent actionLog on resumed legacy states instead of building a partial suffix', () => {
    const state = initializeGame({
      playerNames: ['You', 'A', 'B', 'C'],
      aiPlayers: [{ index: 1, difficulty: 'easy' }, { index: 2, difficulty: 'easy' }, { index: 3, difficulty: 'easy' }],
      humanPlayerId: 'human-player',
      seed: 'legacy-suffix-check',
    });

    const legacyState = { ...state, actionLog: undefined };
    const afterDraw = applyAction(legacyState, 'human-player', { type: 'DRAW' });
    expect(afterDraw).not.toBeNull();
    expect(afterDraw!.actionLog).toBeUndefined();
    expect(buildVisualReplay(afterDraw!, 'human-player')).toBeNull();
  });

  it('returns null instead of a truncated prefix when an action cannot be reconstructed', () => {
    const state = initializeGame({
      playerNames: ['You', 'A', 'B', 'C'],
      aiPlayers: [{ index: 1, difficulty: 'easy' }, { index: 2, difficulty: 'easy' }, { index: 3, difficulty: 'easy' }],
      humanPlayerId: 'human-player',
      seed: 'corrupt-log-check',
    });

    const afterDraw = applyAction(state, 'human-player', { type: 'DRAW' })!;
    const afterDiscard = applyAction(afterDraw, 'human-player', {
      type: 'DISCARD',
      tile: afterDraw.players[0].hand[0],
    })!;

    const corrupted = {
      ...afterDiscard,
      actionLog: [
        ...(afterDiscard.actionLog ?? []),
        { playerId: 'ai_1', type: 'DISCARD' as const, tileId: 'nonexistent_tile_id' },
      ],
    };

    expect(buildVisualReplay(corrupted, 'human-player')).toBeNull();
  });
});
