import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import PhotoHandScorer from '../PhotoHandScorer';

describe('PhotoHandScorer', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    global.fetch = vi.fn();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    global.fetch = originalFetch;
  });

  it('loads a sample hand and computes deterministic HK fan and points', () => {
    render(<PhotoHandScorer onBack={() => {}} />);

    fireEvent.click(screen.getByRole('button', { name: /load sample hand/i }));

    const scoreBox = screen.getByTestId('photo-score-result');
    expect(scoreBox.textContent).toMatch(/Mixed One Suit/i);
    expect(scoreBox.textContent).toMatch(/Total fan/i);
    expect(scoreBox.textContent).toMatch(/pts/i);
  });

  it('lets the user remove and re-add tiles manually', () => {
    render(<PhotoHandScorer onBack={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: /load sample hand/i }));

    // Remove one tile -> 13/14 so score box asks for 14 tiles
    const tray = screen.getByTestId('selected-hand-tiles');
    const firstTileBtn = tray.querySelector('button')!;
    fireEvent.click(firstTileBtn);

    expect(screen.getByText(/HAND TILES \(13\/14\)/i)).toBeInTheDocument();
    expect(screen.getByTestId('photo-score-result').textContent).toMatch(/14 hand tiles/i);

    // Re-add One Dot -> back to 14/14 winning hand
    fireEvent.click(screen.getByRole('button', { name: 'Add One Dot' }));
    expect(screen.getByText(/HAND TILES \(14\/14\)/i)).toBeInTheDocument();
  });

  it('rejects a photo one byte over the upload limit before reading or uploading it', async () => {
    const read = vi.spyOn(FileReader.prototype, 'readAsDataURL');
    render(<PhotoHandScorer onBack={() => {}} />);
    const input = screen.getByLabelText(/upload mahjong hand photo/i);
    const file = new File([new Uint8Array(5_250_001)], 'hand.jpg', { type: 'image/jpeg' });
    fireEvent.change(input, { target: { files: [file] } });

    expect(await screen.findByRole('alert')).toHaveTextContent('Image is too large. Please use a photo under 5 MB.');
    expect(read).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: /scan hand photo/i })).toBeEnabled();
  });

  it('scans a photo exactly at the base64 limit and populates detected tiles', async () => {
    vi.mocked(global.fetch).mockResolvedValue({
      ok: true,
      json: async () => ({
        source: 'gemini',
        handTileIds: [
          'dot_1', 'dot_2', 'dot_3',
          'dot_4', 'dot_5', 'dot_6',
          'dot_7', 'dot_8', 'dot_9',
          'dot_2', 'dot_2', 'dot_2',
          'dot_9', 'dot_9',
        ],
        bonusTileIds: [],
        confidence: 'high',
        notes: 'Detected Pure One Suit hand.',
      }),
    } as Response);

    render(<PhotoHandScorer onBack={() => {}} />);

    const input = screen.getByLabelText(/upload mahjong hand photo/i);
    const file = new File([new Uint8Array(5_250_000)], 'hand.jpg', { type: 'image/jpeg' });
    fireEvent.change(input, { target: { files: [file] } });

    await waitFor(() => {
      expect(screen.getByTestId('photo-scan-note')).toHaveTextContent('Detected Pure One Suit hand.');
    });
    expect(screen.getByTestId('photo-score-result').textContent).toMatch(/8192 pts/);
  });

  it('ignores stale photo scan results if the user edits the hand mid-scan', async () => {
    let resolveScan!: (res: Response) => void;
    vi.mocked(global.fetch).mockReturnValue(
      new Promise<Response>(resolve => {
        resolveScan = resolve;
      }),
    );

    render(<PhotoHandScorer onBack={() => {}} />);

    const input = screen.getByLabelText(/upload mahjong hand photo/i);
    const file = new File(['fake-jpg'], 'hand.jpg', { type: 'image/jpeg' });
    fireEvent.change(input, { target: { files: [file] } });

    // While scan is still in flight, user loads sample hand manually
    fireEvent.click(screen.getByRole('button', { name: /load sample hand/i }));
    expect(screen.getByTestId('photo-score-result').textContent).toMatch(/Mixed One Suit/i);

    // Earlier scan resolves late — must NOT overwrite the user's manual hand
    resolveScan({
      ok: true,
      json: async () => ({
        source: 'gemini',
        handTileIds: ['bamboo_1', 'bamboo_2'],
        bonusTileIds: [],
        confidence: 'medium',
        notes: 'Stale scan result.',
      }),
    } as Response);

    await waitFor(() => {
      expect(screen.getByTestId('photo-score-result').textContent).toMatch(/Mixed One Suit/i);
    });
    expect(screen.queryByText('Stale scan result.')).toBeNull();
  });

  it('exposes accessible wind selector groups with aria-pressed state', () => {
    render(<PhotoHandScorer onBack={() => {}} />);
    const seatGroup = screen.getByRole('group', { name: /seat wind/i });
    const eastBtn = seatGroup.querySelector('button[aria-pressed="true"]');
    expect(eastBtn).not.toBeNull();
    expect(eastBtn!.textContent).toBe('East');
  });
});
