import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import ClubStandings from '../ClubStandings';

it('offers the Cup lobby without inventing player rankings', () => {
  render(<ClubStandings />);
  expect(screen.getByRole('link', { name: 'Host or join a room' })).toHaveAttribute('href', '/multiplayer/lobby');
  expect(screen.queryByRole('list')).toBeNull();
});

it('links private rooms without exposing guest credentials or casual rooms', () => {
  localStorage.setItem('16bit-mahjong-rooms', JSON.stringify([
    { code: 'ABCD1234', token: 'secret', favorite: true, public: false },
    { code: 'WXYZ1234', token: 'secret', favorite: false, public: true },
  ]));
  const { container } = render(<ClubStandings />);
  expect(screen.getByRole('link', { name: /ABCD1234/ })).toHaveAttribute('href', '/multiplayer/game/ABCD1234');
  expect(container.innerHTML).not.toMatch(/secret|WXYZ1234/);
});
