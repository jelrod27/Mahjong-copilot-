import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { buildFakeState, dot, bam, makePlayer } from '@/engine/__tests__/testHelpers';
import PlayerHand from '../PlayerHand';
import PracticeHints, { lowerRiskDiscards } from '../PracticeHints';

it('marks every lower-risk copy without labelling the suggested discard lower risk', () => {
  const hand = [dot(4), dot(4, 2), bam(3)];
  const game = buildFakeState(makePlayer({ hand }));
  game.discardPile = [dot(4, 3), dot(4, 4)];
  const ids = lowerRiskDiscards(game, 0);
  render(
    <>
      <PracticeHints game={game} humanPlayerIndex={0} canDeclareWin={false} lowerRiskIds={ids} />
      <PlayerHand tiles={hand} onTileSelect={vi.fn()} suggestedTileId={bam(3).id} lowerRiskIds={ids} />
    </>,
  );
  expect(screen.getByText('Lower claim risk · 2')).toBeVisible();
  expect(screen.getAllByText('Low')).toHaveLength(2);
  expect(screen.getAllByRole('button', { name: /4 dot.*lower claim risk/ })).toHaveLength(2);
  expect(screen.getByRole('button', { name: /suggested discard/ })).not.toHaveAccessibleName(/lower claim risk/);
});
