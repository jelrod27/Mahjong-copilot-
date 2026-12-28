import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MobileCoachDrawer from '../MobileCoachDrawer';
import { initializeGame } from '@/engine/turnManager';
import { dot } from '@/engine/__tests__/testHelpers';

const initialGame = initializeGame({
  playerNames: ['Human', 'AI 1', 'AI 2', 'AI 3'],
  aiPlayers: [
    { index: 1, difficulty: 'easy' },
    { index: 2, difficulty: 'easy' },
    { index: 3, difficulty: 'easy' },
  ],
  humanPlayerId: 'human-1',
  seed: 'mobile-discard-history',
});
const opponentId = initialGame.players[1].id;
const game = {
  ...initialGame,
  playerDiscards: {
    ...initialGame.playerDiscards,
    [opponentId]: [dot(1)],
  },
};

describe('MobileCoachDrawer accessibility', () => {
  it('shows public melds by opponent while keeping concealed Kong backs hidden', async () => {
    const user = userEvent.setup();
    const players = game.players.map(player => player.id !== opponentId ? player : {
      ...player, melds: [
        { type: 'pung' as const, tiles: [dot(4, 1), dot(4, 2), dot(4, 3)], isConcealed: false },
        { type: 'kong' as const, tiles: [dot(7, 1), dot(7, 2), dot(7, 3), dot(7, 4)], isConcealed: true },
      ],
    });
    render(<MobileCoachDrawer game={{ ...game, players }} humanPlayerId="human-1" faanProjection={null} />);
    await user.click(screen.getByRole('button', { name: /Coach tools.*melds/i }));
    const melds = within(screen.getByRole('group', { name: 'AI 1 melds' }));
    expect(melds.getAllByRole('img', { name: 'Mahjong tile: 4 dot' })).toHaveLength(3);
    expect(melds.getAllByRole('img', { name: 'Mahjong tile: 7 dot' })).toHaveLength(2);
    expect(melds.getAllByRole('img', { name: 'Face-down tile' })).toHaveLength(2);
  });

  it('makes opponent discard history available through keyboard-operable disclosures', async () => {
    const user = userEvent.setup();
    render(<MobileCoachDrawer game={game} humanPlayerId="human-1" faanProjection={null} />);

    const coachTools = screen.getByRole('button', { name: /Coach tools/ });
    coachTools.focus();
    await user.keyboard('{Enter}');
    const discardReading = screen.getByRole('button', { name: /^Expand discard reading .+/i });
    expect(discardReading).toHaveAttribute('aria-expanded', 'false');

    discardReading.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('button', { name: /^Collapse discard reading .+/i })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('AI 1')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Mahjong tile: 1 dot' })).toBeInTheDocument();
  });
});
