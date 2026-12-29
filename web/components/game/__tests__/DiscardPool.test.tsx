import { afterEach, describe, it, expect, vi } from 'vitest';
import { act, render } from '@testing-library/react';
import DiscardPool from '../DiscardPool';
import type { Tile } from '@/models/Tile';
import { dot } from '@/engine/__tests__/testHelpers';

vi.mock('../RetroTile', () => ({
  default: ({ tile }: { tile: Tile }) => <div data-testid={`tile-${tile.id}`} />,
}));

describe('DiscardPool', () => {
  afterEach(() => vi.useRealTimers());

  it('expires a claimed discard even when another room snapshot arrives mid-animation', () => {
    vi.useFakeTimers();
    const snapshot = (tiles: Tile[]) => (
      <DiscardPool discards={tiles} playerDiscards={{ p1: tiles }} playerNames={{ p1: 'Mei' }} />
    );
    const { container, rerender } = render(snapshot([dot(1), dot(2)]));
    rerender(snapshot([dot(1)]));
    act(() => vi.advanceTimersByTime(150));
    rerender(snapshot([dot(1)]));
    expect(container.querySelector('.animate-tile-depart')).not.toBeNull();
    act(() => vi.advanceTimersByTime(100));
    expect(container.querySelector('.animate-tile-depart')).toBeNull();
  });

  it('renders departing ghost tile only in the discarder section, not duplicated per player', () => {
    const [t1, t2, t3] = [dot(1), dot(2), dot(3)];
    const playerNames = { p1: 'You', p2: 'Mei' };

    const { container, rerender } = render(
      <DiscardPool
        discards={[t1, t2, t3]}
        playerDiscards={{ p1: [t1, t2], p2: [t3] }}
        playerNames={playerNames}
      />,
    );

    // t2 leaves p1's discard pool (e.g. claimed by an opponent)
    rerender(
      <DiscardPool
        discards={[t1, t3]}
        playerDiscards={{ p1: [t1], p2: [t3] }}
        playerNames={playerNames}
      />,
    );

    const ghosts = container.querySelectorAll('.animate-tile-depart');
    expect(ghosts).toHaveLength(1);
    expect(ghosts[0].querySelector('[data-testid="tile-dot_2_1"]')).not.toBeNull();
  });
});
