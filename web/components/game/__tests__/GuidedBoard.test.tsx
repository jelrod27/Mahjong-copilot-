import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Provider } from 'react-redux';
import { store } from '@/store';
import { initializeMatch } from '@/engine/matchManager';
import { saveGame } from '@/lib/matchStorage';
import GuidedBoard from '../GuidedBoard';
import useGameController from '../useGameController';

vi.mock('@/engine/rng', async importOriginal => ({
  ...(await importOriginal<typeof import('@/engine/rng')>()),
  randomSeed: () => 'guided-practice',
}));
vi.mock('@/lib/soundManager', () => ({ default: { play: vi.fn() } }));

function Practice() {
  const controller = useGameController('easy', 'single', true, false, 0, 'off', 'guided', 'fixed');
  if (!controller.game) return null;
  return <GuidedBoard game={controller.game} controller={controller} onDiscard={controller.discardSelected} />;
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });

it('deals untimed practice, offers one hint and allows a manual discard without touching the solo save', () => {
  const saved = initializeMatch({
    mode: 'full', difficulty: 'hard', playerNames: ['You', 'A', 'B', 'C'],
    humanPlayerId: 'human-player', seed: 'resume-me',
  });
  saveGame(saved, saved.currentHand);
  const original = localStorage.getItem('mahjong_match_in_progress');

  render(<Provider store={store}><Practice /></Provider>);
  act(() => { vi.advanceTimersByTime(350); });
  const tiles = screen.getAllByTestId('human-hand-tile');
  expect(tiles).toHaveLength(14);
  expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  expect(screen.getByText('Guided hand · Untimed')).toBeVisible();
  expect(screen.getAllByText(/· NPC/)).toHaveLength(3);
  expect(screen.getAllByTestId('opponent-tile-count').map(count => count.textContent))
    .toEqual(Array(3).fill('13 concealed tiles'));
  fireEvent.click(screen.getByRole('button', { name: 'Ask Copilot' }));
  expect(screen.getAllByRole('button', { name: /suggested discard/ })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: /suggested discard/ }));
  act(() => { vi.advanceTimersByTime(60_000); });
  expect(screen.getAllByTestId('human-hand-tile')).toHaveLength(14);
  fireEvent.click(screen.getByTestId('discard-tile-button'));
  expect(screen.getAllByTestId('human-hand-tile')).toHaveLength(13);
  expect(localStorage.getItem('mahjong_match_in_progress')).toBe(original);
});

it('accepts an immediate tile selection and discard after the automatic draw', () => {
  render(<Provider store={store}><Practice /></Provider>);
  act(() => { vi.advanceTimersByTime(300); });
  const tiles = screen.getAllByTestId('human-hand-tile');
  expect(tiles).toHaveLength(14);
  fireEvent.click(tiles[0].querySelector('button')!);
  fireEvent.click(screen.getByTestId('discard-tile-button'));
  expect(screen.getAllByTestId('human-hand-tile')).toHaveLength(13);
});
