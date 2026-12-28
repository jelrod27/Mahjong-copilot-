import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import HandReplayScrubber from '../HandReplayScrubber';
import { initializeGame, applyAction } from '@/engine/turnManager';
import type { Tile } from '@/models/Tile';

vi.mock('../RetroTile', () => ({
  default: ({ tile }: { tile: Tile }) => <div data-testid={`tile-${tile.id}`} />,
}));
vi.mock('../ExposedMelds', () => ({
  default: () => null,
}));

describe('HandReplayScrubber visual replay', () => {
  it('renders reconstructed board tiles, shanten badge, and scrubber controls when actionLog is present', () => {
    let state = initializeGame({
      playerNames: ['You', 'Mei', 'Hana', 'Yuki'],
      aiPlayers: [
        { index: 1, difficulty: 'easy' },
        { index: 2, difficulty: 'easy' },
        { index: 3, difficulty: 'easy' },
      ],
      humanPlayerId: 'human-player',
      seed: 'scrubber-visual-1',
    });

    // Dealer (human) draws then discards a tile
    state = applyAction(state, 'human-player', { type: 'DRAW' })!;
    state = applyAction(state, 'human-player', { type: 'DISCARD', tile: state.players[0].hand[0] })!;

    render(<HandReplayScrubber gameState={state} humanPlayerId="human-player" />);

    const toggle = screen.getByRole('button', { name: /visual board replay/i });
    fireEvent.click(toggle);

    expect(screen.getByTestId('replay-visual-board')).toBeInTheDocument();
    expect(screen.getByTestId('replay-shanten-badge')).toBeInTheDocument();
    expect(screen.getByText(/Your hand at turn 1/i)).toBeInTheDocument();

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent(/turn 1.*shanten.*Wall/i);
    expect(status.querySelector('[data-testid^="tile-"]')).toBeNull();

    // Jump back to opening deal (turn 0)
    fireEvent.click(screen.getByRole('button', { name: /jump to first turn/i }));
    expect(status).toHaveTextContent(/turn 0.*shanten.*Wall/i);
    expect(screen.getByText(/Your hand at turn 0/i)).toBeInTheDocument();
  });
});
