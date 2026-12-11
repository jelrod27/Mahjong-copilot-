import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { recordFloorWin } from '@/lib/parlour';
import ParlourPage from '../ParlourClient';

it('introduces the next rival and links a floor win to its reward', () => {
  recordFloorWin(1, 1);
  render(<ParlourPage />);
  expect(screen.getByText(/Riko · Athletic challenger/)).toBeVisible();
  expect(screen.getByRole('link', { name: /Summer Ferry tiles earned/ }))
    .toHaveAttribute('href', '/cosmetics#seasons');
});
