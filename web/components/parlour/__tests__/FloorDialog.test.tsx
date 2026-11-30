import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import FloorDialog from '../FloorDialog';

vi.mock('@/components/npc/CharacterPortrait', () => ({
  default: () => <div data-testid="npc-portrait" />,
}));

describe('FloorDialog', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('renders static dialogue immediately without fetching when matchContext is omitted', () => {
    render(
      <FloorDialog
        npcId="mei"
        kind="preMatch"
        floorNumber={1}
        floorName="Tea Room"
        actionLabel="Sit down"
        onAction={() => {}}
      />,
    );

    expect(screen.getByTestId('floor-dialog')).toBeInTheDocument();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('enhances post-match dialogue with Gemini response when available', async () => {
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => ({
        source: 'gemini',
        line: 'You took every single tile I needed!',
        gamLine: 'Sharp eyes tonight.',
      }),
    } as Response);

    render(
      <FloorDialog
        npcId="mei"
        kind="winMatch"
        floorNumber={1}
        floorName="Tea Room"
        actionLabel="Climb to floor 2"
        onAction={() => {}}
        matchContext={{ playerScore: 300, rivalScore: 120, handsPlayed: 4 }}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('You took every single tile I needed!')).toBeInTheDocument();
    });
    expect(screen.getByText(/Sharp eyes tonight/i)).toBeInTheDocument();
  });
});
