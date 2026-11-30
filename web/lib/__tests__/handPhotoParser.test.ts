import { describe, it, expect } from 'vitest';
import {
  ALL_TILE_FACES,
  isValidTileId,
  sanitizeTileIds,
  scoreManualHand,
} from '../handPhotoParser';
import { WindTile, type TileId } from '@/models/Tile';

describe('handPhotoParser', () => {
  it('exposes all 42 distinct Hong Kong Mahjong tile faces', () => {
    expect(ALL_TILE_FACES).toHaveLength(42);
    expect(isValidTileId('bamboo_1')).toBe(true);
    expect(isValidTileId('dragon_red')).toBe(true);
    expect(isValidTileId('flower_Plum')).toBe(true);
    expect(isValidTileId('not_a_tile')).toBe(false);
  });

  it('sanitizes invalid IDs, separates bonus tiles, and caps physical copy counts', () => {
    const result = sanitizeTileIds([
      'dot_5', 'dot_5', 'dot_5', 'dot_5', 'dot_5', // 5th copy dropped
      'flower_Plum', 'flower_Plum', // 2nd flower copy dropped
      'invalid_tile',
      'dragon_red',
    ]);
    expect(result.handTileIds).toEqual(['dot_5', 'dot_5', 'dot_5', 'dot_5', 'dragon_red']);
    expect(result.bonusTileIds).toEqual(['flower_Plum']);
  });

  it('scores a valid 14-tile Pure One Suit hand deterministically with scoring.ts', () => {
    const pureDots: TileId[] = [
      'dot_1', 'dot_2', 'dot_3',
      'dot_4', 'dot_5', 'dot_6',
      'dot_7', 'dot_8', 'dot_9',
      'dot_2', 'dot_2', 'dot_2',
      'dot_9', 'dot_9',
    ];

    const out = scoreManualHand({
      handTileIds: pureDots,
      bonusTileIds: [],
      seatWind: WindTile.EAST,
      prevailingWind: WindTile.EAST,
      isSelfDrawn: true,
      isConcealed: true,
    });

    expect(out.isValidWin).toBe(true);
    expect(out.scoring).not.toBeNull();
    // Pure One Suit (7) + Self-Drawn (1) + Concealed (1) + No Flowers (1) = 10+ fan (Limit)
    expect(out.scoring!.totalFan).toBeGreaterThanOrEqual(10);
    expect(out.scoring!.totalPoints).toBe(8192);
  });

  it('rejects incomplete or non-winning 14-tile hands clearly', () => {
    const incomplete = scoreManualHand({
      handTileIds: ['dot_1', 'dot_2'],
      bonusTileIds: [],
      seatWind: WindTile.EAST,
      prevailingWind: WindTile.EAST,
      isSelfDrawn: false,
      isConcealed: true,
    });
    expect(incomplete.isValidWin).toBe(false);
    expect(incomplete.error).toMatch(/14 hand tiles/i);

    const invalid14: TileId[] = [
      'dot_1', 'dot_3', 'dot_5', 'dot_7', 'dot_9',
      'bamboo_1', 'bamboo_4', 'bamboo_7',
      'character_2', 'character_5', 'character_8',
      'wind_east', 'wind_south', 'dragon_red',
    ];
    const notWin = scoreManualHand({
      handTileIds: invalid14,
      bonusTileIds: [],
      seatWind: WindTile.EAST,
      prevailingWind: WindTile.EAST,
      isSelfDrawn: false,
      isConcealed: true,
    });
    expect(notWin.isValidWin).toBe(false);
    expect(notWin.error).toMatch(/valid Hong Kong Mahjong winning hand/i);
  });

  it('preserves exposed melds so an exposed chow cannot be regrouped into All Pungs', () => {
    // Exposed 1-2-3 bamboo chow + concealed 1-1-2-2-3-3 bamboo + 4-4-4 char + 5-5 dot
    const out = scoreManualHand({
      handTileIds: [
        'bamboo_1', 'bamboo_1', 'bamboo_2', 'bamboo_2', 'bamboo_3', 'bamboo_3',
        'character_4', 'character_4', 'character_4',
        'dot_5', 'dot_5',
      ],
      exposedMelds: [{ type: 'chow', tileIds: ['bamboo_1', 'bamboo_2', 'bamboo_3'] }],
      bonusTileIds: [],
      seatWind: WindTile.EAST,
      prevailingWind: WindTile.EAST,
      isSelfDrawn: false,
      isConcealed: false,
    });

    expect(out.isValidWin).toBe(true);
    expect(out.scoring).not.toBeNull();
    expect(out.scoring!.fans.some(f => /All Pungs/i.test(f.name))).toBe(false);
  });

  it('respects explicit winningTileIndex when distinguishing pair vs pung completion', () => {
    // Four concealed pungs + pair on discard: pair completion gets Four Concealed Pungs (limit),
    // while pung completion does not.
    const tiles: TileId[] = [
      'dot_1', 'dot_1', 'dot_1',
      'dot_4', 'dot_4', 'dot_4',
      'bamboo_7', 'bamboo_7', 'bamboo_7',
      'character_9', 'character_9', 'character_9',
      'wind_east', 'wind_east',
    ];

    const onPair = scoreManualHand({
      handTileIds: tiles,
      bonusTileIds: [],
      winningTileIndex: 13, // completes pair
      seatWind: WindTile.SOUTH,
      prevailingWind: WindTile.SOUTH,
      isSelfDrawn: false,
      isConcealed: true,
    });

    const onPung = scoreManualHand({
      handTileIds: tiles,
      bonusTileIds: [],
      winningTileIndex: 0, // completes pung by discard
      seatWind: WindTile.SOUTH,
      prevailingWind: WindTile.SOUTH,
      isSelfDrawn: false,
      isConcealed: true,
    });

    expect(onPair.isValidWin).toBe(true);
    expect(onPung.isValidWin).toBe(true);
    expect(onPair.scoring!.totalFan).toBeGreaterThan(onPung.scoring!.totalFan);
  });
});
