import { expect, it, vi } from 'vitest';
import { tileKey } from '@/models/Tile';
import { applyAction, initializeGame } from '../turnManager';
import { getTutorAdvice } from '../tutor';
import * as winDetection from '../winDetection';

it('checks shanten once per discard face and classifies every physical copy', () => {
  const initial = initializeGame({
    seed: 'mj-audit-0', playerNames: ['East', 'South', 'West', 'North'],
    aiPlayers: [], humanPlayerId: 'east',
  });
  const state = applyAction(initial, 'east', { type: 'DRAW' })!;
  const hand = state.players[0].hand;
  const faces = new Set(hand.map(tileKey));
  expect(faces.size).toBeLessThan(hand.length);

  const shanten = vi.spyOn(winDetection, 'calculateShanten');
  try {
    const advice = getTutorAdvice(state, 0);
    expect(advice?.tileClassifications?.map(c => c.tileId).sort()).toEqual(hand.map(t => t.id).sort());
    expect(shanten).toHaveBeenCalledTimes(1 + faces.size); // Current hand plus each discard.
  } finally {
    shanten.mockRestore();
  }
});
