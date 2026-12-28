import { expect, it } from 'vitest';
import { buildFakeState, dot, makePlayer } from '@/engine/__tests__/testHelpers';
import { discardLabel } from '../discardLabel';

it('names the robbable Kong and its owner instead of the previous discard during claims', () => {
  const game = buildFakeState(
    makePlayer({ id: 'east', name: 'Hana', hand: [] }),
    [makePlayer({ id: 'south', name: 'Mei', hand: [] })],
  );
  game.discardPile = [dot(1)];
  game.playerDiscards.east = [dot(1)];
  game.turnPhase = 'claim';
  game.isRobKongOpportunity = true;
  game.lastDiscardedBy = 'south';
  game.lastDiscardedTile = dot(5);
  expect(discardLabel(game)).toBe('Mei · 5 dot');

  game.turnPhase = 'draw';
  game.isRobKongOpportunity = false;
  expect(discardLabel(game)).toBe('Hana · 1 dot');
});
