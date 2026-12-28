import { describe, it, expect } from 'vitest';
import { initializeGame, applyAction, canActInClaimWindow } from '../turnManager';
import { getAIDecision, getAIClaimDecision } from '../ai';
import { getLegalClaims } from '../turnManager';
import { initializeMatch } from '../matchManager';
import { buildVisualReplay } from '../handReplay';
import { getBestClaimSubmission } from '../claiming';
import { redactFor } from '../redaction';
import { GamePhase, gameStateFromJson, gameStateToJson } from '@/models/GameState';

describe('buildVisualReplay', () => {
  it('replays a complete discard win after a save round trip', () => {
    let state = initializeMatch({
      mode: 'full', difficulty: 'easy', playerNames: ['You', 'A', 'B', 'C'],
      humanPlayerId: 'human-player', seed: 'replay-0', minFaan: 1,
    }).currentHand!;

    for (let step = 0; step < 500 && state.phase === GamePhase.PLAYING; step++) {
      if (state.turnPhase === 'claim') {
        const actor = state.players.find(p => canActInClaimWindow(state, p.id));
        if (!actor) throw new Error('Expected a claimant');
        const idx = state.players.indexOf(actor);
        const claims = getLegalClaims(state, idx);
        const decision = getAIClaimDecision(state, idx, claims);
        const next = applyAction(state, actor.id, decision.action);
        if (!next) throw new Error('Expected a legal action');
        state = next;
      } else {
        const idx = state.currentPlayerIndex;
        const actor = state.players[idx];
        const action = state.turnPhase === 'draw'
          ? { type: 'DRAW' as const }
          : getAIDecision(state, idx).action;
        const next = applyAction(state, actor.id, action);
        if (!next) throw new Error('Expected a legal action');
        state = next;
      }
    }

    expect(state.phase).toBe(GamePhase.FINISHED);
    expect(state.isSelfDrawn).toBe(false);
    expect(state.actionLog?.at(-1)).toMatchObject({ type: 'CLAIM', claimType: 'win' });
    const saved = JSON.stringify(gameStateToJson(state));
    const replay = buildVisualReplay(gameStateFromJson(JSON.parse(saved)), 'human-player');
    expect(replay).not.toBeNull();
    expect(replay!.frames.length).toBeGreaterThan(3);

    // First frame is the opening deal
    expect(replay!.frames[0].actionSummary).toBe('Opening deal');
    expect(replay!.frames[0].viewerHand.length).toBeGreaterThanOrEqual(13);

    // Final reconstructed frame matches the live human hand tile IDs
    const lastFrame = replay!.frames[replay!.frames.length - 1];
    expect(lastFrame.actorId).toBe(state.winnerId);
    expect(lastFrame.turningPoint?.kind).toBe('win');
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

  function competingClaims() {
    const dealt = initializeGame({
      playerNames: ['You', 'A', 'B', 'C'], aiPlayers: [], humanPlayerId: 'human-player',
      seed: 'double-2',
    });
    const draw = applyAction(dealt, 'human-player', { type: 'DRAW' })!;
    const discard = applyAction(draw, 'human-player', {
      type: 'DISCARD', tile: draw.players[0].hand.find(t => t.id === 'character_6_1')!,
    })!;
    const pung = getBestClaimSubmission(getLegalClaims(discard, 3))!;
    return applyAction(discard, 'ai_3', { type: 'CLAIM', ...pung })!;
  }

  it('attributes the resolved pung to its owner even when a lower-priority chow arrives last', () => {
    const pending = competingClaims();
    const chow = getBestClaimSubmission(getLegalClaims(pending, 1))!;
    const resolved = applyAction(pending, 'ai_1', { type: 'CLAIM', ...chow })!;
    const restored = gameStateFromJson(JSON.parse(JSON.stringify(gameStateToJson(resolved))));
    const last = buildVisualReplay(restored, 'ai_3')!.frames.at(-1)!;
    expect(last.actorId).toBe('ai_3');
    expect(last.actionSummary).toContain('pung');
    expect(last.viewerMelds).toEqual(resolved.players[3].melds);
  });

  it('hides pending claims in the action log from other seats', () => {
    const pending = competingClaims();
    expect(pending.actionLog?.at(-1)?.type).toBe('CLAIM');
    expect(gameStateToJson(redactFor(pending, 1)).actionLog).toBeUndefined();
  });

  it('falls back to the timeline for an invalid saved wall replay', () => {
    const saved = { ...competingClaims(), seed: 'room-v1:' + 'ff'.repeat(143) };
    expect(buildVisualReplay(saved, 'human-player')).toBeNull();
  });

  it('drops malformed replay data without losing a playable saved hand', () => {
    const saved = gameStateToJson(competingClaims());
    saved.actionLog.push({ type: 'CLAIM', playerId: 'ai_1', claimType: 'chow' });
    const restored = gameStateFromJson(saved);
    expect(buildVisualReplay(restored, 'human-player')).toBeNull();
    expect(applyAction(restored, 'ai_1', { type: 'PASS' })!.actionLog).toBeUndefined();
  });

  it('rejects a legal but truncated log that ends before the actual final board', () => {
    const pending = competingClaims();
    const resolved = applyAction(pending, 'ai_1', { type: 'PASS' })!;
    expect(buildVisualReplay({ ...resolved, actionLog: pending.actionLog }, 'ai_3')).toBeNull();
  });
});
