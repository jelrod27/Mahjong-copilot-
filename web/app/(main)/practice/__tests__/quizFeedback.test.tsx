import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { store } from '@/store';
import { isWinningHand } from '@/engine/winDetection';
import { HAND_QUESTIONS } from '../HandRecognition';
import ScoringQuiz from '../ScoringQuiz';

vi.mock('../shuffle', () => ({ shuffle: <T,>(items: T[]) => [...items] }));

it.each(HAND_QUESTIONS)('illustrates the hand described by $explanation', ({ groups, isValid }) => {
  expect(isWinningHand(groups.flat())).toBe(isValid);
});

it('reveals the scoring details after each answer and preserves the score between questions', () => {
  render(<Provider store={store}><ScoringQuiz onBack={vi.fn()} /></Provider>);
  expect(screen.getByText('0 correct')).toBeVisible();
  expect(screen.queryByText('Dragon Pung: +1')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '3 fan' }));
  expect(screen.getByText('Correct!')).toBeVisible();
  expect(screen.getByText('Dragon Pung: +1')).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Next Question' }));
  expect(screen.getByText('1/1 correct')).toBeVisible();
  expect(screen.queryByText('Seat Flower: +1')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '4 fan' }));
  expect(screen.getByText('Not quite')).toBeVisible();
  expect(screen.getByText('1/2 correct')).toBeVisible();
  expect(screen.getByText('Seat Flower: +1')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Next Question' })).toBeEnabled();
});
