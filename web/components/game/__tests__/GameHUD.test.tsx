import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import GameHUD from '../GameHUD';
import { WindTile } from '@/models/Tile';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('@/store/hooks', () => ({
  useAppDispatch: () => vi.fn(),
  useAppSelector: () => true,
}));

describe('GameHUD round progress denominator', () => {
  it('shows round denominator R2/4 · H3 in compact full-match mode', () => {
    render(
      <GameHUD
        confirmLeave={() => true}
        wallCount={42}
        prevailingWind={WindTile.SOUTH}
        turnPhase="discard"
        handNumber={3}
        matchMode="full"
      />,
    );

    const badge = screen.getByTestId('round-progress-badge');
    expect(badge.textContent).toContain('南');
    expect(badge.textContent).toContain('R2/4');
    expect(badge.textContent).toContain('H3');
  });

  it('shows R1/1 · H2 in quick-match mode', () => {
    render(
      <GameHUD
        confirmLeave={() => true}
        wallCount={55}
        prevailingWind={WindTile.EAST}
        turnPhase="discard"
        handNumber={2}
        matchMode="quick"
      />,
    );

    expect(screen.getByTestId('round-progress-badge')).toHaveTextContent(/R1\/1.*H2/);
  });
});
