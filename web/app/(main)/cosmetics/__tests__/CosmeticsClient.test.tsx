import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { rootReducer } from '@/store/reducers/rootReducer';
import CosmeticsPage from '../CosmeticsClient';
import { AppConstants } from '@/constants/appConstants';

vi.mock('@/components/game/RetroTile', () => ({
  default: () => <div data-testid="retro-tile" />,
}));
vi.mock('@/components/npc/CharacterPortrait', () => ({
  default: () => <div data-testid="npc-portrait" />,
}));

function renderWithStore() {
  const store = configureStore({ reducer: rootReducer });
  return render(
    <Provider store={store}>
      <CosmeticsPage />
    </Provider>,
  );
}

describe('CosmeticsPage hydration (F2)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('shows ACTIVE on the persisted table felt immediately on reload before async Redux init', () => {
    localStorage.setItem(AppConstants.TABLE_FELT_KEY, 'tournament-red');

    renderWithStore();

    const redCard = screen.getByTestId('felt-card-tournament-red');
    expect(redCard.textContent).toContain('ACTIVE');
  });

  it('updates ACTIVE immediately when clicking a different felt card', async () => {
    localStorage.setItem(AppConstants.TABLE_FELT_KEY, 'tournament-red');

    renderWithStore();

    const blackCard = screen.getByTestId('felt-card-casino-black');
    await act(async () => {
      fireEvent.click(blackCard);
    });
    expect(blackCard.textContent).toContain('ACTIVE');
    expect(screen.getByTestId('felt-card-tournament-red').textContent).not.toContain('ACTIVE');
  });
});
