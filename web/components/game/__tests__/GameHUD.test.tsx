import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import GameHUD from '../GameHUD';
import { WindTile } from '@/models/Tile';
import type { Player } from '@/models/GameState';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => vi.fn(),
  useAppSelector: () => true,
}));

const PLAYERS: Player[] = [
  { id: 'p0', name: 'You', isAI: false, hand: [], melds: [], score: 100, seatWind: WindTile.EAST, isDealer: true, flowers: [] },
];

describe('GameHUD round progress denominator', () => {
  it('shows round denominator R2/4 · H3 in compact full-match mode', () => {
    render(
      <GameHUD
        wallCount={42}
        prevailingWind={WindTile.SOUTH}
        currentPlayerIndex={0}
        players={PLAYERS}
        turnPhase="discard"
        handNumber={3}
        matchMode="full"
        compact
      />,
    );

    const badge = screen.getByTestId('round-progress-badge');
    expect(badge.textContent).toContain('南');
    expect(badge.textContent).toContain('R2/4');
    expect(badge.textContent).toContain('H3');
  });

  it('shows Round 1/1 · Hand 2 in desktop quick-match mode', () => {
    render(
      <GameHUD
        wallCount={55}
        prevailingWind={WindTile.EAST}
        currentPlayerIndex={0}
        players={PLAYERS}
        turnPhase="discard"
        handNumber={2}
        matchMode="quick"
      />,
    );

    expect(screen.getByTestId('desktop-round-progress')).toHaveTextContent('Round 1/1 · Hand 2');
  });
});
