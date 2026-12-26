import { describe, it, expect } from 'vitest';
import { projectFaan } from '../faanProjection';
import { WindTile, DragonTile, TileSuit } from '@/models/Tile';
import { MeldInfo } from '@/models/GameState';
import { bam, dot, char, dragonTile, windTile, flowerTile, seasonTile } from './testHelpers';

const EMPTY_MELDS: MeldInfo[] = [];

describe('projectFaan', () => {
  describe('locked-in fans', () => {
    it('reports Concealed + No Flowers when no melds exposed and no flowers drawn', () => {
      const hand = [dot(1), dot(2), dot(3), bam(4), bam(5), bam(6), char(7), char(8), char(9), dot(5), dot(5, 2), windTile(WindTile.EAST), windTile(WindTile.EAST, 2)];
      const result = projectFaan(hand, EMPTY_MELDS, WindTile.EAST, WindTile.EAST);

      const names = result.lockedIn.map(f => f.name);
      expect(names).toContain('Concealed Hand');
      expect(names).toContain('No Flowers');
    });

    it('drops Concealed Hand once a non-concealed meld is exposed', () => {
      const hand = [dot(1), dot(2), dot(3), bam(4), bam(5), bam(6), char(7), char(8), char(9), dot(5)];
      const melds: MeldInfo[] = [
        { type: 'pung', tiles: [dragonTile(DragonTile.RED), dragonTile(DragonTile.RED, 2), dragonTile(DragonTile.RED, 3)], isConcealed: false },
      ];
      const result = projectFaan(hand, melds, WindTile.EAST, WindTile.EAST);

      const names = result.lockedIn.map(f => f.name);
      expect(names).not.toContain('Concealed Hand');
    });

    it('counts an exposed dragon pung as locked-in Red Dragon faan', () => {
      const hand = [dot(1), dot(2), dot(3), bam(4), bam(5), bam(6)];
      const melds: MeldInfo[] = [
        { type: 'pung', tiles: [dragonTile(DragonTile.RED), dragonTile(DragonTile.RED, 2), dragonTile(DragonTile.RED, 3)], isConcealed: false },
      ];
      const result = projectFaan(hand, melds, WindTile.EAST, WindTile.EAST);
      const names = result.lockedIn.map(f => f.name);
      expect(names).toContain('Red Dragon');
    });

    it('counts exposed seat wind pung as Seat Wind faan (not Prevailing) when they differ', () => {
      const hand = [dot(1), dot(2), dot(3), bam(4), bam(5), bam(6)];
      const melds: MeldInfo[] = [
        { type: 'pung', tiles: [windTile(WindTile.EAST), windTile(WindTile.EAST, 2), windTile(WindTile.EAST, 3)], isConcealed: false },
      ];
      const result = projectFaan(hand, melds, WindTile.EAST, WindTile.SOUTH);
      const names = result.lockedIn.map(f => f.name);
      expect(names).toContain('Seat Wind');
      expect(names).not.toContain('Prevailing Wind');
    });

    it('counts both Seat and Prevailing when a wind pung satisfies both', () => {
      const melds: MeldInfo[] = [
        { type: 'pung', tiles: [windTile(WindTile.EAST), windTile(WindTile.EAST, 2), windTile(WindTile.EAST, 3)], isConcealed: false },
      ];
      const result = projectFaan([dot(1)], melds, WindTile.EAST, WindTile.EAST);
      const names = result.lockedIn.map(f => f.name);
      expect(names).toContain('Seat Wind');
      expect(names).toContain('Prevailing Wind');
    });

    it('drops No Flowers and pays only for the flower that matches the seat', () => {
      const hand = [dot(1), dot(2), dot(3)];
      // East is seat 1. Plum is flower #1 and matches; Orchid (#2) pays nothing.
      const flowers = [flowerTile('Plum', 1), flowerTile('Orchid', 2)];
      const result = projectFaan(hand, EMPTY_MELDS, WindTile.EAST, WindTile.EAST, flowers);

      const names = result.lockedIn.map(f => f.name);
      expect(names).not.toContain('No Flowers');
      // `scoring.ts` has no per-flower fan. Projecting one promised faan the
      // hand could never score — the meter said 2, the hand paid 1.
      expect(names).not.toContain('Flower Tiles');
      expect(names.filter(n => n === 'Seat Flower')).toHaveLength(1);
    });

    it('pays nothing at all for flowers that match neither seat nor a set', () => {
      const flowers = [flowerTile('Orchid', 1), flowerTile('Chrysanthemum', 2)];
      const result = projectFaan([dot(1)], EMPTY_MELDS, WindTile.EAST, WindTile.EAST, flowers);

      const names = result.lockedIn.map(f => f.name);
      // East seat, neither flower matches: `evaluateFans` awards zero here, and
      // withholds No Flowers too because the hand is not clean.
      expect(names).not.toContain('No Flowers');
      expect(names).not.toContain('Flower Tiles');
      expect(names).not.toContain('Seat Flower');
    });

    it('pays a complete set of seasons as a set, not per tile', () => {
      const seasons = ['Spring', 'Summer', 'Autumn', 'Winter']
        .map((n, i) => seasonTile(n, i + 1));
      const result = projectFaan([dot(1)], EMPTY_MELDS, WindTile.EAST, WindTile.EAST, seasons);

      const names = result.lockedIn.map(f => f.name);
      expect(result.lockedIn.filter(f => f.name === 'All Four Seasons')).toHaveLength(1);
      expect(result.lockedIn.find(f => f.name === 'All Four Seasons')?.fan).toBe(2);
      // Spring is season #1 and matches an east seat, but the set absorbs it.
      expect(names).not.toContain('Seat Flower');
    });

    it('pays a complete set as a set, not per tile', () => {
      const flowers = ['Plum', 'Orchid', 'Chrysanthemum', 'Bamboo']
        .map((n, i) => flowerTile(n, i + 1));
      const result = projectFaan([dot(1)], EMPTY_MELDS, WindTile.EAST, WindTile.EAST, flowers);

      const names = result.lockedIn.map(f => f.name);
      expect(result.lockedIn.find(f => f.name === 'All Four Flowers')?.fan).toBe(2);
      // Plum is flower #1 and matches an east seat, but a complete set absorbs
      // its own seat tile rather than paying for it twice.
      expect(names).not.toContain('Seat Flower');
    });

    it('awards Seat Flower when a flower matches seat position', () => {
      // East seat (position 1) matches Plum (flower #1)
      const flowers = [flowerTile('Plum', 1)];
      const result = projectFaan([dot(1)], EMPTY_MELDS, WindTile.EAST, WindTile.EAST, flowers);
      const names = result.lockedIn.map(f => f.name);
      expect(names).toContain('Seat Flower');
    });
  });

  describe('in-progress fans', () => {
    it('flags Half Flush (Mixed One Suit) progress when dominated by one suit + honors', () => {
      // 9 dots + 1 honor pair + a couple off-suit; just on the cusp
      const hand = [
        dot(1), dot(2), dot(3), dot(4), dot(5), dot(6), dot(7), dot(8), dot(9),
        windTile(WindTile.EAST), windTile(WindTile.EAST, 2),
        bam(1), bam(2),
      ];
      const result = projectFaan(hand, EMPTY_MELDS, WindTile.EAST, WindTile.EAST);
      const names = result.inProgress.map(f => f.name);
      expect(names).toContain('Mixed One Suit');
    });

    it('flags Pure One Suit progress when all visible tiles are one suit and no honors', () => {
      const hand = [
        dot(1), dot(2), dot(3), dot(4), dot(5), dot(6), dot(7), dot(8), dot(9),
        dot(1, 2), dot(2, 2), dot(3, 2), dot(4, 2),
      ];
      const result = projectFaan(hand, EMPTY_MELDS, WindTile.EAST, WindTile.EAST);
      const pure = result.inProgress.find(f => f.name === 'Pure One Suit');
      expect(pure).toBeDefined();
      expect(pure?.fan).toBe(7);
      expect(pure?.progress).toBe(1);
    });

    it('does NOT suggest All Pungs when chows already exposed', () => {
      const melds: MeldInfo[] = [
        { type: 'chow', tiles: [dot(1), dot(2), dot(3)], isConcealed: false },
      ];
      const hand = [bam(5), bam(5, 2), bam(5, 3), char(7), char(7, 2), char(7, 3)];
      const result = projectFaan(hand, melds, WindTile.EAST, WindTile.EAST);
      const names = result.inProgress.map(f => f.name);
      expect(names).not.toContain('All Pungs');
    });

    it('suggests All Pungs when exposed + concealed triplets count >= 2 with no chows', () => {
      const melds: MeldInfo[] = [
        { type: 'pung', tiles: [bam(5), bam(5, 2), bam(5, 3)], isConcealed: false },
      ];
      const hand = [char(7), char(7, 2), char(7, 3), dot(1), dot(2)];
      const result = projectFaan(hand, melds, WindTile.EAST, WindTile.EAST);
      const ap = result.inProgress.find(f => f.name === 'All Pungs');
      expect(ap).toBeDefined();
      expect(ap?.fan).toBe(3);
    });

    it('flags a dragon pair in hand as in-progress toward a dragon pung', () => {
      const hand = [
        dot(1), dot(2), dot(3),
        dragonTile(DragonTile.GREEN), dragonTile(DragonTile.GREEN, 2),
      ];
      const result = projectFaan(hand, EMPTY_MELDS, WindTile.EAST, WindTile.EAST);
      const entry = result.inProgress.find(f => f.name === 'Green Dragon');
      expect(entry).toBeDefined();
      expect(entry?.fan).toBe(1);
    });
  });

  describe('shanten + tenpai', () => {
    it('reports tenpai (shanten 0) and waits when hand is one away', () => {
      // Hand missing 3-dot to complete 1-2-3 chow
      const hand = [
        dot(1), dot(2),
        dot(4), dot(5), dot(6),
        bam(1), bam(2), bam(3),
        bam(4), bam(5), bam(6),
        char(7), char(7, 2),
      ];
      const result = projectFaan(hand, EMPTY_MELDS, WindTile.EAST, WindTile.EAST);
      expect(result.shanten).toBeLessThanOrEqual(0);
      expect(result.waits.length).toBeGreaterThan(0);
    });

    it('populates bestCase when tenpai', () => {
      const hand = [
        dot(1), dot(2),
        dot(4), dot(5), dot(6),
        bam(1), bam(2), bam(3),
        bam(4), bam(5), bam(6),
        char(7), char(7, 2),
      ];
      const result = projectFaan(hand, EMPTY_MELDS, WindTile.EAST, WindTile.EAST);
      expect(result.bestCase).not.toBeNull();
      expect(result.bestCase!.totalFan).toBeGreaterThanOrEqual(0);
    });

    it('returns empty waits when hand is far from winning', () => {
      const hand = [dot(1), bam(3), char(5), dot(7), bam(9)];
      const result = projectFaan(hand, EMPTY_MELDS, WindTile.EAST, WindTile.EAST);
      expect(result.waits).toHaveLength(0);
      expect(result.bestCase).toBeNull();
    });

    it('detects tenpai when the player has exposed melds', () => {
      // Regression: meld-aware shanten + wait finding. 3 chows + 1 lone
      // bamboo + an exposed pung = tenpai waiting for a second bam(1).
      const melds: MeldInfo[] = [
        { type: 'pung', tiles: [dragonTile(DragonTile.RED), dragonTile(DragonTile.RED, 2), dragonTile(DragonTile.RED, 3)], isConcealed: false },
      ];
      const hand = [
        dot(1), dot(2), dot(3),
        bam(4), bam(5), bam(6),
        char(7), char(8), char(9),
        bam(1),
      ];
      const result = projectFaan(hand, melds, WindTile.EAST, WindTile.EAST);
      expect(result.waits.length).toBeGreaterThan(0);
      expect(result.shanten).toBe(0);
      expect(result.bestCase).not.toBeNull();
    });

    it('does not report waits when all four copies are already held', () => {
      // Player holds all 4 East winds — can't draw a 5th.
      const hand = [
        windTile(WindTile.EAST, 1), windTile(WindTile.EAST, 2),
        windTile(WindTile.EAST, 3), windTile(WindTile.EAST, 4),
        dot(1), dot(2), dot(3),
        bam(4), bam(5), bam(6),
        char(7), char(8), char(9),
      ];
      const result = projectFaan(hand, EMPTY_MELDS, WindTile.EAST, WindTile.EAST);
      expect(result.waits).not.toContain('east Wind');
      expect(result.shanten).toBe(1);
    });

    it('only shows tenpai before a discard when a live wait can remain after it', () => {
      const hand = [
        bam(1), bam(2), dot(4), dot(5), dot(6), char(1), char(2), char(3),
        char(9), char(9, 2), windTile(WindTile.NORTH),
      ];
      const withKong = (rank: number) => projectFaan(hand, [{
        type: 'kong', tiles: [1, 2, 3, 4].map(copy => bam(rank, copy)), isConcealed: true,
      }], WindTile.EAST, WindTile.EAST);

      expect(withKong(3).shanten).toBe(1);
      expect(withKong(4).shanten).toBe(0);
    });
  });

  describe('faan range', () => {
    it('projectedMin equals sum of locked-in fans', () => {
      const hand = [dot(1), dot(2), dot(3)];
      const result = projectFaan(hand, EMPTY_MELDS, WindTile.EAST, WindTile.EAST);
      const lockedSum = result.lockedIn.reduce((s, f) => s + f.fan, 0);
      expect(result.projectedMin).toBe(lockedSum);
    });

    it('projectedMax is at least projectedMin', () => {
      const hand = [
        dot(1), dot(2), dot(3), dot(4), dot(5), dot(6), dot(7), dot(8), dot(9),
        dot(1, 2), dot(2, 2), dot(3, 2), dot(4, 2),
      ];
      const result = projectFaan(hand, EMPTY_MELDS, WindTile.EAST, WindTile.EAST);
      expect(result.projectedMax).toBeGreaterThanOrEqual(result.projectedMin);
    });
  });

  describe('edge cases', () => {
    it('handles an empty hand without throwing', () => {
      const result = projectFaan([], EMPTY_MELDS, WindTile.EAST, WindTile.EAST);
      expect(result).toBeDefined();
      expect(result.lockedIn.some(f => f.name === 'Concealed Hand')).toBe(true);
    });

    it('filters out bonus tiles from main hand analysis', () => {
      // Flower in main hand is a mis-use pattern (flowers belong in `flowers`),
      // but the function must still handle it. Compare against the same hand
      // without the flower to prove bonus tiles don't affect suit counts or
      // in-progress projections.
      const baseHand = [dot(1), dot(2), dot(3)];
      const hand = [...baseHand, flowerTile('Plum', 1)];
      const result = projectFaan(hand, EMPTY_MELDS, WindTile.EAST, WindTile.EAST);
      const withoutFlower = projectFaan(baseHand, EMPTY_MELDS, WindTile.EAST, WindTile.EAST);

      expect(result.inProgress).toEqual(withoutFlower.inProgress);
      expect(result.projectedMin).toBe(withoutFlower.projectedMin);
      expect(result.projectedMax).toBe(withoutFlower.projectedMax);
    });
  });
});
