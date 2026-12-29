import { render, screen, within } from '@testing-library/react';
import { expect, it } from 'vitest';
import { initializeMatch } from '@/engine/matchManager';
import { dot } from '@/engine/__tests__/testHelpers';
import OpponentSeat from '../OpponentSeat';

const game = initializeMatch({
  mode: 'quick', difficulty: 'easy', seed: 'seat-count', humanPlayerId: 'human',
  playerNames: ['You', 'Yuki', 'Hana', 'Mei'],
}).currentHand!;

it.each([true, false])('labels the concealed count separately from melds and score (compact=%s)', compact => {
  const seat = (handSize: number, active: boolean) => {
    const players = game.players.map((player, index) => index !== 2 ? player : {
      ...player,
      hand: player.hand.slice(0, handSize),
      melds: [{ type: 'pung' as const, isConcealed: false, tiles: [dot(4, 1), dot(4, 2), dot(4, 3)] }],
    });
    const view = { ...game, players };
    return <OpponentSeat
      gameState={view} player={view.players[2]} playerIndex={2} position="top"
      npcId="hana" isCurrentTurn={active} compact={compact} score={500}
    />;
  };

  const { rerender } = render(seat(11, true));
  const group = screen.getByRole('group', { name: 'Hana, west seat' });
  expect(group).toHaveAttribute('aria-current', 'true');
  const count = within(group).getByTestId('opponent-tile-count');
  expect(count).toHaveTextContent(/^11 concealed tiles$/);
  rerender(seat(10, false));
  expect(group).not.toHaveAttribute('aria-current');
  expect(count).toHaveTextContent(/^10 concealed tiles$/);
  rerender(seat(1, false));
  expect(count).toHaveTextContent(/^1 concealed tile$/);
});
