import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import AdaptiveQuizCoach from '../AdaptiveQuizCoach';

describe('AdaptiveQuizCoach', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('fetches tailored explanation on click and shows memory hook', async () => {
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => ({
        source: 'gemini',
        explanation: 'A sequence of 1-2-3 is a Chow, not a Pung.',
        memoryHook: 'Chow = consecutive (1-2-3), Pung = triple (5-5-5).',
      }),
    } as Response);

    render(
      <AdaptiveQuizCoach
        quizType="hand-recognition"
        prompt="1-2-3 Dots, 4-5-6 Bamboo..."
        selectedAnswer="Invalid"
        correctAnswer="Valid"
        staticExplanation="Four valid sets plus one pair."
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /explain why my answer missed/i }));

    await waitFor(() => {
      expect(screen.getByText(/A sequence of 1-2-3 is a Chow/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Memory hook:/i)).toBeInTheDocument();
  });

  it('shows graceful offline alert on fetch failure', async () => {
    vi.mocked(global.fetch).mockRejectedValue(new Error('network'));

    render(
      <AdaptiveQuizCoach
        quizType="tile-quiz"
        prompt="Red Dragon"
        selectedAnswer="Green Dragon"
        correctAnswer="Red Dragon"
        staticExplanation="Red Dragon shows 中."
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /explain why my answer missed/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/offline/i);
    });
  });
});
