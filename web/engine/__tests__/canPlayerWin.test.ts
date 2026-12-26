import { describe, it, expect } from 'vitest';
import { canPlayerWin } from '../winDetection';
import { dot, bam, char, windTile, dragonTile, buildAllPungsHand } from './testHelpers';
import { MeldInfo } from '@/models/GameState';
import { TileSuit, TileType, WindTile, DragonTile } from '@/models/Tile';

describe('canPlayerWin', () => {
  describe('concealed hand (no melds)', () => {
    it('returns true for a winning hand with no exposed melds', () => {
      expect(canPlayerWin(buildAllPungsHand(), [])).toBe(true);
    });

    it('returns false for a non-winning hand with no melds', () => {
      const hand = [
        dot(1, 1), dot(3, 1), dot(5, 1),
        bam(2, 1), bam(4, 1), bam(6, 1),
        char(1, 1), char(3, 1), char(5, 1),
        windTile(WindTile.EAST, 1),
        windTile(WindTile.SOUTH, 1),
        dragonTile(DragonTile.RED, 1),
        dragonTile(DragonTile.GREEN, 1),
        dragonTile(DragonTile.WHITE, 1),
      ];
      expect(canPlayerWin(hand, [])).toBe(false);
    });
  });

  describe('hand with exposed melds', () => {
    it('returns true when pung melds complete a winning hand', () => {
      // Player has 2 concealed pungs + a pair (8 tiles in hand)
      // and 2 exposed pungs (6 tiles in melds) — total 14 = winning
      const hand = [
        dot(3, 1), dot(3, 2), dot(3, 3),  // concealed pung of 3-dot
        dot(4, 1), dot(4, 2), dot(4, 3),  // concealed pung of 4-dot
        dot(5, 1), dot(5, 2),              // pair of 5-dot
      ];
      const melds: MeldInfo[] = [
        {
          tiles: [dot(1, 4), dot(1, 5), dot(1, 6)],  // exposed pung of 1-dot
          type: 'pung',
          isConcealed: false,
        },
        {
          tiles: [dot(2, 4), dot(2, 5), dot(2, 6)],  // exposed pung of 2-dot
          type: 'pung',
          isConcealed: false,
        },
      ];
      // This should be TRUE — hand + melds = winning hand
      // But isWinningHand(hand) alone returns false (only 8 tiles)
      expect(canPlayerWin(hand, melds)).toBe(true);
    });

    it('returns true when chow melds complete a winning hand', () => {
      // Player has concealed pung + pair (5 tiles) + 3 exposed chows (9 tiles)
      const hand = [
        dot(7, 1), dot(7, 2), dot(7, 3),  // concealed pung of 7-dot
        dot(9, 1), dot(9, 2),              // pair of 9-dot
      ];
      const melds: MeldInfo[] = [
        {
          tiles: [dot(1, 1), dot(2, 1), dot(3, 1)],  // chow 1-2-3
          type: 'chow',
          isConcealed: false,
        },
        {
          tiles: [dot(4, 1), dot(5, 1), dot(6, 1)],  // chow 4-5-6
          type: 'chow',
          isConcealed: false,
        },
        {
          tiles: [dot(1, 2), dot(2, 2), dot(3, 2)],  // chow 1-2-3 (different copy)
          type: 'chow',
          isConcealed: false,
        },
      ];
      expect(canPlayerWin(hand, melds)).toBe(true);
    });

    it('returns true with a mix of pung and chow melds', () => {
      // 1 exposed pung + 1 exposed chow + 2 concealed pungs + pair
      const hand = [
        dot(5, 1), dot(5, 2), dot(5, 3),  // concealed pung of 5-dot
        dot(7, 1), dot(7, 2), dot(7, 3),  // concealed pung of 7-dot
        dot(9, 1), dot(9, 2),              // pair of 9-dot
      ];
      const melds: MeldInfo[] = [
        {
          tiles: [dot(1, 1), dot(2, 1), dot(3, 1)],  // chow 1-2-3
          type: 'chow',
          isConcealed: false,
        },
        {
          tiles: [dot(4, 4), dot(4, 5), dot(4, 6)],  // pung of 4-dot
          type: 'pung',
          isConcealed: false,
        },
      ];
      expect(canPlayerWin(hand, melds)).toBe(true);
    });

    it('rejects three concealed tiles and three exposed melds (12 tiles total)', () => {
      const hand = [
        dot(7, 1), dot(7, 2),  // only a pair, not enough
        dot(8, 1),              // random tile
      ];
      const melds: MeldInfo[] = [
        {
          tiles: [dot(1, 1), dot(2, 1), dot(3, 1)],  // chow
          type: 'chow',
          isConcealed: false,
        },
        {
          tiles: [dot(4, 1), dot(5, 1), dot(6, 1)],  // chow
          type: 'chow',
          isConcealed: false,
        },
        {
          tiles: [dot(9, 1), dot(9, 2), dot(9, 3)],  // pung
          type: 'pung',
          isConcealed: false,
        },
      ];
      expect(canPlayerWin(hand, melds)).toBe(false);
    });

    it.each([
      { suit: 'wind', hand: [windTile(WindTile.EAST, 1), windTile(WindTile.EAST, 2)] },
      { suit: 'dot', hand: [dot(8, 1), dot(8, 2)] },
    ])('accepts a $suit pair with four exposed pungs', ({ hand }) => {
      const melds: MeldInfo[] = [
        { tiles: [dot(1, 1), dot(1, 2), dot(1, 3)], type: 'pung', isConcealed: false },
        { tiles: [dot(2, 1), dot(2, 2), dot(2, 3)], type: 'pung', isConcealed: false },
        { tiles: [dot(3, 1), dot(3, 2), dot(3, 3)], type: 'pung', isConcealed: false },
        { tiles: [dot(4, 1), dot(4, 2), dot(4, 3)], type: 'pung', isConcealed: false },
      ];
      expect(canPlayerWin(hand, melds)).toBe(true);
    });
  });
});