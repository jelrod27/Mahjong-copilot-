import { configureStore } from '@reduxjs/toolkit';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Provider } from 'react-redux';
import { expect, it } from 'vitest';
import { getDailyState, recordDailyResult } from '@/lib/dailyHand';
import { recordFloorWin } from '@/lib/parlour';
import { initializeSettings } from '@/store/actions/settingsActions';
import { rootReducer } from '@/store/reducers/rootReducer';
import CosmeticsPage from '../CosmeticsClient';

function openCollection() {
  const store = configureStore({ reducer: rootReducer });
  render(<Provider store={store}><CosmeticsPage /></Provider>);
  return store;
}

it('shows every seasonal preview with the requirement before it can be equipped', () => {
  openCollection();
  expect(screen.getByText(/0\/4 collected/)).toBeVisible();
  expect(screen.getByTestId('palette-card-spring')).toHaveTextContent('Finish your first Daily Hand');
  expect(screen.getByTestId('palette-card-summer')).toHaveTextContent('Clear floor 1');
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    expect(screen.getByTestId(`palette-card-${season}`)).toBeDisabled();
  }
  expect(screen.getByTestId('palette-card-high-contrast')).toBeEnabled();
  expect(screen.getByTestId('felt-card-harbour')).toHaveAttribute('aria-pressed', 'true');
});

it('uses lifetime records, keeps a set after a missed day and persists the selection', async () => {
  for (const day of [1, 2, 3]) {
    recordDailyResult({ outcome: 'loss', fan: 0, points: 0, scoreChange: -8 }, new Date(Date.UTC(2025, 1, day)));
  }
  recordFloorWin(1, 1);
  expect(getDailyState().streak).toBe(0);
  openCollection();
  expect(screen.getByText(/3\/4 collected/)).toBeVisible();
  expect(screen.getByTestId('palette-card-summer')).toBeEnabled();
  expect(screen.getByTestId('palette-card-winter')).toBeDisabled();
  const autumn = screen.getByTestId('palette-card-autumn');
  fireEvent.click(autumn);
  await waitFor(() => expect(autumn).toHaveAttribute('aria-pressed', 'true'));

  const fresh = configureStore({ reducer: rootReducer });
  await fresh.dispatch(initializeSettings());
  expect(fresh.getState().settings.tilePalette).toBe('autumn');
});
