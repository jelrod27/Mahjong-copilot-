import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { dot } from '@/engine/__tests__/testHelpers';
import PlayerHand from '../PlayerHand';

it('keeps the same physical copy as the rack stop through sorting and recovers when it leaves', async () => {
  const user = userEvent.setup();
  const tiles = [dot(3), dot(3, 2), dot(1)];
  const onTileSelect = vi.fn();
  const { rerender } = render(<PlayerHand tiles={tiles} onTileSelect={onTileSelect} arrowNavigation />);
  await user.tab();
  await user.keyboard('{ArrowRight}');
  const copy = screen.getAllByRole('button')[1];
  expect(copy).toHaveFocus();
  expect(onTileSelect).not.toHaveBeenCalled();

  rerender(<PlayerHand tiles={[tiles[2], tiles[0], tiles[1]]} onTileSelect={onTileSelect} arrowNavigation />);
  expect(copy).toHaveAttribute('tabindex', '0');
  expect(screen.getAllByRole('button')[2]).toBe(copy);

  rerender(<PlayerHand tiles={[tiles[2], tiles[0]]} onTileSelect={onTileSelect} arrowNavigation />);
  expect(screen.getAllByRole('button').map(button => button.tabIndex)).toEqual([0, -1]);
});

it('leaves the default tab order alone on tables without arrow navigation', () => {
  render(<PlayerHand tiles={[dot(1), dot(2)]} onTileSelect={vi.fn()} />);
  expect(screen.getAllByRole('button').map(button => button.tabIndex)).toEqual([0, 0]);
});
