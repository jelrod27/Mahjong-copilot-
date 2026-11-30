import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import UncleGamCoach from '../UncleGamCoach';
import type { HandReviewSummary } from '@/engine/reviewAnalyzer';

vi.mock('@/components/npc/CharacterPortrait', () => ({
  default: () => <div data-testid="gam-portrait" />,
}));

const SUMMARY: HandReviewSummary = {
  outcome: 'won',
  winnerName: 'You',
  isSelfDrawn: true,
  dealtIn: false,
  winningTileName: '5 Dot',
  seatWind: 'east',
  prevailingWind: 'east',
  playerHandTiles: ['5 Dot', '5 Dot'],
  playerExposedMelds: [],
  playerDiscards: ['North Wind'],
  flowerCount: 0,
  passedClaimCount: 0,
  totalTurns: 18,
  finalShanten: -1,
  scoring: { totalFan: 3, totalPoints: 64, fans: [{ name: 'Self-Drawn', fan: 1 }] },
  deterministicInsights: [{ type: 'good', message: 'You won this hand with a self-drawn win!' }],
};

describe('UncleGamCoach', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('requests post-hand coaching on demand and supports follow-up questions', async () => {
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => ({
        source: 'gemini',
        headline: 'Crisp concealed finish',
        explanation: 'Staying concealed protected your extra fan and self-draw sealed it.',
        nextTip: 'Keep an eye on matching seat winds for quick bonus fan.',
      }),
    } as Response);

    render(<UncleGamCoach mode="post-hand" summary={SUMMARY} />);

    fireEvent.click(screen.getByRole('button', { name: /ask uncle gam/i }));

    await waitFor(() => {
      expect(screen.getByText('Crisp concealed finish')).toBeInTheDocument();
    });
    expect(screen.getByText(/Gemini Coach/i)).toBeInTheDocument();

    // Submit follow-up question
    const input = screen.getByLabelText(/follow-up question/i);
    fireEvent.change(input, { target: { value: 'Should I have claimed?' } });
    fireEvent.submit(input.closest('form')!);

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });
  });

  it('renders compact live-tip trigger and displays error gracefully on failure', async () => {
    vi.mocked(global.fetch).mockRejectedValue(new Error('offline'));

    render(
      <UncleGamCoach
        mode="live-tip"
        context={{
          adviceType: 'discard',
          tutorMessage: 'Discard North Wind.',
          handTiles: ['North Wind', '2 Dot'],
        }}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /ask uncle gam why/i }));

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent(/could not reach uncle gam/i);
    });
  });
});
