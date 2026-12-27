/**
 * Check that loadGame() recovers usable hands, clears irreparable saves
 * and accepts valid saves unchanged.
 *
 * Structure: build a real baseline via initializeMatch + saveGame, then
 * tamper with the raw JSON per case before calling loadGame().
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { saveGame, loadGame, canResume } from '../matchStorage';
import { initializeMatch } from '@/engine/matchManager';
import { applyAction, getLegalClaims, canActInClaimWindow } from '@/engine/turnManager';
import { getAIDecision, getAIClaimDecision } from '@/engine/ai';
import { validateSavedGamePayload } from '../savedGameValidator';
import type { GameState } from '@/models/GameState';
import type { GameAction } from '@/engine/types';

const KEY = 'mahjong_match_in_progress';

function getRaw(): string | null {
  return localStorage.getItem(KEY);
}

function getPayload(): Record<string, unknown> {
  return JSON.parse(getRaw()!);
}

function setPayload(payload: Record<string, unknown>): void {
  localStorage.setItem(KEY, JSON.stringify(payload));
}

function getGame(payload: Record<string, unknown>): Record<string, unknown> {
  return (payload['game'] ?? (payload['match'] as Record<string, unknown>)['currentHand']) as Record<string, unknown>;
}

describe('matchStorage validation', () => {
  let basePayload: Record<string, unknown>;

  beforeEach(() => {
    const match = initializeMatch({
      mode: 'quick',
      difficulty: 'easy',
      playerNames: ['You', 'West AI', 'North AI', 'East AI'],
      humanPlayerId: 'player-0',
      seed: 'validation-test',
    });

    saveGame(match, match.currentHand);
    basePayload = getPayload();
  });

  it('accepts a valid baseline save', () => {
    const result = loadGame();
    expect(result).not.toBeNull();
    expect(getRaw()).not.toBeNull();
  });

  it('keeps a valid save when the browser temporarily denies reads', () => {
    const before = getRaw();
    const read = vi.spyOn(localStorage, 'getItem').mockImplementationOnce(() => {
      throw new DOMException('Access denied', 'SecurityError');
    });
    try {
      expect(canResume()).toBe(false);
    } finally {
      read.mockRestore();
    }
    expect(getRaw()).toBe(before);
    expect(loadGame()?.game?.seed).toBe('validation-test');
  });

  it('recovers settled scores after a damaged recap without replaying the last hand', () => {
    const match = basePayload.match as Record<string, unknown>;
    Object.assign(match, {
      phase: 'betweenHands', currentHand: null, handNumber: 2,
      playerScores: [620, 460, 460, 460],
    });
    Object.assign(getGame(basePayload), { phase: 'finished', winningTile: { id: 'bad', suit: 'wind' } });
    setPayload(basePayload);

    expect(canResume()).toBe(true);
    const saved = loadGame()!;
    expect(saved.match?.playerScores).toEqual([620, 460, 460, 460]);
    expect(saved.match?.phase).toBe('betweenHands');
    expect(saved.game).toBeNull();
  });

  it('does not reopen an active hand when the match has already settled it', () => {
    const match = basePayload.match as Record<string, unknown>;
    match.phase = 'betweenHands';
    setPayload(basePayload);

    const saved = loadGame()!;
    expect(saved.match?.phase).toBe('betweenHands');
    expect(saved.game).toBeNull();
  });

  it.each([
    { phase: 'paused' }, { phase: 'waiting' }, { phase: 'dealing' }, { turnPhase: 'endOfTurn' },
  ])('falls back to a playable hand if the live state cannot advance (%j)', state => {
    Object.assign(getGame(basePayload), state);
    setPayload(basePayload);

    expect(loadGame()?.game).toMatchObject({ phase: 'playing', turnPhase: 'draw' });
  });

  it('uses the backup if the live hand has lost the human seat', () => {
    const players = getGame(basePayload).players as { id: string }[];
    players[0].id = 'other';
    setPayload(basePayload);

    expect(loadGame()?.game?.players[0].id).toBe('player-0');
  });

  it.each(['AI', 'duplicate'])('rejects a hand with an ambiguous %s seat before mapping IDs', kind => {
    const players = getGame(basePayload).players as { id: string; isAI: boolean }[];
    if (kind === 'AI') players[0].isAI = true;
    else players[1].id = players[0].id;
    setPayload(basePayload);

    const restored = loadGame()!.game!;
    expect(restored.players[0].isAI).toBe(false);
    expect(new Set(restored.players.map(p => p.id)).size).toBe(4);
  });

  it.each([{ currentDealerIndex: 42 }, { humanPlayerId: undefined }])(
    'does not offer to deal a hand with damaged seat data (%j)', fields => {
      Object.assign(basePayload.match as object, { phase: 'betweenHands', currentHand: null }, fields);
      basePayload.game = null;
      setPayload(basePayload);

      expect(canResume()).toBe(false);
    },
  );

  it.each(['turnHistory', 'pendingClaims'])('checks tile faces in %s before restoring a hand', field => {
    const game = getGame(basePayload);
    const tile = { id: 'bad', suit: 'bamboo' };
    game[field] = field === 'turnHistory' ? [{ action: 'discard', tile }] : [{ claimType: 'pung', tiles: [tile] }];
    expect(validateSavedGamePayload(basePayload)).toMatchObject({ ok: false });
  });

  it.each([
    { claimablePlayers: 'player-0' },
    { passedPlayers: [null] },
    { drawResult: { reason: 'wallExhausted', tenpaiPlayerIds: [] } },
  ])('falls back before translating malformed player lists (%j)', damage => {
    Object.assign(getGame(basePayload), damage);
    setPayload(basePayload);
    const hand = loadGame()!.game!;
    expect(hand.claimablePlayers).toEqual([]);
    expect(hand.passedPlayers).toEqual([]);
    expect(hand.drawResult).toBeUndefined();
  });

  it('recovers the latest draw rather than rewinding to the opening deal', () => {
    const { match, game } = loadGame()!;
    const drawn = applyAction(game!, game!.players[game!.currentPlayerIndex].id, { type: 'DRAW' })!;
    expect(drawn.lastDrawnTile).toBeDefined();
    saveGame(match, drawn);
    const payload = getPayload();
    getGame(payload).players = [];
    setPayload(payload);

    const recovered = loadGame()!.game!;
    expect(recovered.turnPhase).toBe('discard');
    expect(recovered.lastDrawnTile).toEqual(drawn.lastDrawnTile);
    expect(recovered.wall).toEqual(drawn.wall);
  });

  it.each([
    ['difficulty', 'expert'],
    ['difficulty', undefined],
    ['phase', 'paused'],
  ])('rejects a match with invalid %s (%s) before resume', (field, value) => {
    const match = basePayload.match as Record<string, unknown>;
    match[field] = value;
    setPayload(basePayload);

    expect(canResume()).toBe(false);
    expect(loadGame()).toBeNull();
  });

  it.each([
    { suit: 'dot' }, { suit: 'character', number: 0 }, { suit: 'bamboo', number: 10 },
    { suit: 'wind', wind: 'up' }, { suit: 'dragon', dragon: 'blue' },
    { suit: 'flower', flower: 'Rose' }, { suit: 'season', season: 'May' },
    { suit: 'wind', wind: 'east', number: 1 }, { suit: 'unknown', number: 3 },
  ])('rejects a tile with an invalid $suit face in the only available hand', face => {
    const match = basePayload.match as Record<string, unknown>;
    match.currentHand = null;
    const game = getGame(basePayload);
    const players = game.players as { hand: unknown[] }[];
    players[0].hand[0] = { id: 'damaged', ...face };
    setPayload(basePayload);

    expect(validateSavedGamePayload(basePayload)).toMatchObject({ ok: false });
    expect(canResume()).toBe(false);
  });

  // A real match past the first draw: the drawn tile is in the player's hand and in
  // lastDrawnTile, and each discard is in discardPile, playerDiscards and
  // lastDiscardedTile. Counting those references as separate tiles used to make every
  // mid-hand save look illegal, so loadGame deleted the match the player was in.
  it('accepts a real match saved mid-hand, after draws and discards', () => {
    const match = initializeMatch({
      mode: 'quick',
      difficulty: 'easy',
      playerNames: ['You', 'West AI', 'North AI', 'East AI'],
      humanPlayerId: 'player-0',
      seed: 'mid-hand-test',
    });

    let hand = match.currentHand!;
    for (let turn = 0; turn < 8; turn++) {
      if (hand.turnPhase !== 'draw' && hand.turnPhase !== 'discard') break;
      const current = hand.players[hand.currentPlayerIndex];
      const action: GameAction = hand.turnPhase === 'draw'
        ? { type: 'DRAW' }
        : { type: 'DISCARD', tile: current.hand[0] };

      // A rejected action must say so here, not surface later as a null dereference.
      const next = applyAction(hand, current.id, action);
      expect(next, `turn ${turn}: ${action.type} by ${current.id} was rejected`).not.toBeNull();
      hand = next!;

      saveGame({ ...match, currentHand: hand }, hand);

      const loaded = loadGame();
      expect(loaded, `turn ${turn} (${hand.turnPhase}) was rejected`).not.toBeNull();
      expect(loaded!.game!.players).toHaveLength(4);
      expect(getRaw()).not.toBeNull();
    }
  });

  // Stronger than the eight-turn case above: play whole hands through the real engine
  // — draws, discards, claims, melds, kongs, flower replacements — and require every
  // state the engine can reach to validate. This is what keeps a future tightening of
  // the validator from rejecting legal play.
  it.each(['seed-a', 'seed-b'])('accepts every state of a full hand played with %s', seed => {
    const match = initializeMatch({
      mode: 'quick',
      difficulty: 'hard',
      playerNames: ['You', 'West AI', 'North AI', 'East AI'],
      humanPlayerId: 'player-0',
      seed,
    });

    let hand = match.currentHand!;
    let steps = 0;

    const expectValid = () => {
      saveGame({ ...match, currentHand: hand }, hand);
      const result = validateSavedGamePayload(JSON.parse(getRaw()!));
      expect(result, `step ${steps} (${hand.turnPhase})`).toEqual({ ok: true });
    };

    expectValid();
    while (hand.phase === 'playing' && steps < 500) {
      steps++;
      const current = hand.players[hand.currentPlayerIndex];
      let next: GameState | null;

      if (hand.turnPhase === 'draw') {
        next = applyAction(hand, current.id, { type: 'DRAW' });
      } else if (hand.turnPhase === 'discard') {
        next = applyAction(hand, current.id, getAIDecision(hand, hand.currentPlayerIndex).action);
      } else if (hand.turnPhase === 'claim') {
        // The claim window is simultaneous — drive whichever eligible claimant
        // still owes an answer. `currentPlayerIndex` is the next drawer here.
        const claimantId = hand.claimablePlayers.find(id => canActInClaimWindow(hand, id));
        expect(claimantId, `step ${steps}: claim window with no eligible claimant`).toBeDefined();
        const claimantIndex = hand.players.findIndex(p => p.id === claimantId);
        const claims = getLegalClaims(hand, claimantIndex);
        const decision = claims.length > 0
          ? getAIClaimDecision(hand, claimantIndex, claims)
          : { action: { type: 'PASS' as const } };
        // A claim can be invalidated between decision and application (the min-faan
        // gate); passing instead is legitimate, a rejected pass is not.
        next = applyAction(hand, claimantId!, decision.action)
          ?? applyAction(hand, claimantId!, { type: 'PASS' });
      } else {
        break;
      }

      expect(next, `step ${steps}: ${hand.turnPhase} action was rejected`).not.toBeNull();
      hand = next!;
      expectValid();
    }

    expect(steps).toBeGreaterThan(10);
  });

  // These cases must remain unrecoverable even with a second saved copy.
  function storeCorruptHand(payload: Record<string, unknown>) {
    (payload.match as Record<string, unknown>).currentHand = payload.game;
    setPayload(payload);
  }

  it('rejects a hand inflated to 200 copies of one tile', () => {
    const payload = structuredClone(basePayload);
    const game = getGame(payload);
    const players = game['players'] as Record<string, unknown>[];
    const fakeTile = { id: 'bamboo_1_1', suit: 'bamboo', type: 'suit', number: 1, nameEnglish: 'One Bamboo', nameChinese: '一索', nameJapanese: '一索', assetPath: 'assets/tiles/bamboo_1.svg' };
    players[0]['hand'] = Array.from({ length: 200 }, () => ({ ...fakeTile }));
    storeCorruptHand(payload);

    expect(loadGame()).toBeNull();
    expect(getRaw()).toBeNull();
  });

  it('rejects five copies of the same tile kind across wall and hand', () => {
    const payload = structuredClone(basePayload);
    const game = getGame(payload);
    const fakeTile = { id: 'dot_5_1', suit: 'dot', type: 'suit', number: 5, nameEnglish: 'Five Dot', nameChinese: '五筒', nameJapanese: '五筒', assetPath: 'assets/tiles/dot_5.svg' };
    // Place 5 copies total: 3 in wall + 2 in player 0's hand
    const wall = (game['wall'] as Record<string, unknown>[]).slice(0, 3);
    for (let i = 0; i < 3; i++) wall[i] = { ...fakeTile, id: `dot_5_${i + 1}` };
    game['wall'] = wall;
    const players = game['players'] as Record<string, unknown>[];
    const hand = (players[0]['hand'] as Record<string, unknown>[]).slice(0, 2);
    hand[0] = { ...fakeTile, id: 'dot_5_a' };
    hand[1] = { ...fakeTile, id: 'dot_5_b' };
    players[0]['hand'] = hand;
    storeCorruptHand(payload);

    expect(loadGame()).toBeNull();
    expect(getRaw()).toBeNull();
  });

  it('rejects a players array with 3 entries', () => {
    const payload = structuredClone(basePayload);
    const game = getGame(payload);
    const players = (game['players'] as unknown[]).slice(0, 3);
    game['players'] = players;
    storeCorruptHand(payload);

    expect(loadGame()).toBeNull();
    expect(getRaw()).toBeNull();
  });

  it('rejects currentPlayerIndex of 99', () => {
    const payload = structuredClone(basePayload);
    const game = getGame(payload);
    game['currentPlayerIndex'] = 99;
    storeCorruptHand(payload);

    expect(loadGame()).toBeNull();
    expect(getRaw()).toBeNull();
  });

  it('rejects an invalid game phase', () => {
    const payload = structuredClone(basePayload);
    const game = getGame(payload);
    game['phase'] = 'hacked';
    storeCorruptHand(payload);

    expect(loadGame()).toBeNull();
    expect(getRaw()).toBeNull();
  });

  it('rejects turnHistory inflated to 5000 entries', () => {
    const payload = structuredClone(basePayload);
    const game = getGame(payload);
    game['turnHistory'] = Array.from({ length: 5000 }, (_, i) => ({
      turnNumber: i,
      playerId: 'player-0',
      action: 'draw',
      timestamp: new Date().toISOString(),
    }));
    storeCorruptHand(payload);

    expect(loadGame()).toBeNull();
    expect(getRaw()).toBeNull();
  });

  it('rejects non-numeric playerScores on the match', () => {
    const payload = structuredClone(basePayload);
    const match = payload['match'] as Record<string, unknown>;
    match['playerScores'] = ['a', 'b', 'c', 'd'];
    setPayload(payload);

    expect(loadGame()).toBeNull();
    expect(getRaw()).toBeNull();
  });

  it('rejects non-object garbage stored at the key', () => {
    localStorage.setItem(KEY, '"just a string"');

    expect(loadGame()).toBeNull();
    expect(getRaw()).toBeNull();
  });
});
