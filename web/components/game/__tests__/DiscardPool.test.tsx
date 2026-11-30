import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import DiscardPool from '../DiscardPool';
import { Tile, TileSuit, TileType } from '@/models/Tile';

vi.mock('../RetroTile', () => ({
  default: ({ tile }: { tile: Tile }) => <div data-testid={`tile-${tile.id}`} />,
}));

function makeTile(id: string, num: number): Tile {
  return {
    id,
    suit: TileSuit.DOT,
    type: TileType.SUIT,
    number: num,
    nameEnglish: `${num} Dot`,
    nameChinese: `${num}筒`,
    nameJapanese: `${num}筒`,
    assetPath: '',
  };
}

describe('DiscardPool', () => {
  it('renders departing ghost tile only in the discarder section, not duplicated per player', () => {
    const t1 = makeTile('dot_1_1', 1);
    const t2 = makeTile('dot_2_1', 2);
    const t3 = makeTile('dot_3_1', 3);
    const playerNames = { p1: 'You', p2: 'Mei' };

    const { container, rerender } = render(
      <DiscardPool
        discards={[t1, t2, t3]}
        playerDiscards={{ p1: [t1, t2], p2: [t3] }}
        playerNames={playerNames}
      />,
    );

    // t2 leaves p1's discard pool (e.g. claimed by an opponent)
    rerender(
      <DiscardPool
        discards={[t1, t3]}
        playerDiscards={{ p1: [t1], p2: [t3] }}
        playerNames={playerNames}
      />,
    );

    const ghosts = container.querySelectorAll('.animate-tile-depart');
    expect(ghosts).toHaveLength(1);
    expect(ghosts[0].querySelector('[data-testid="tile-dot_2_1"]')).not.toBeNull();
  });
});
