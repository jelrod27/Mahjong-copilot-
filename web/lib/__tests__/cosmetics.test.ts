import { describe, expect, it } from 'vitest';
import {
  TILE_PALETTES,
  TABLE_FELTS,
  ROSTERS,
  DEFAULT_TILE_PALETTE,
  DEFAULT_TABLE_FELT,
  DEFAULT_ROSTER,
  getTilePalette,
  getTableFelt,
  getRoster,
  isPaletteUnlocked,
} from '../cosmetics';
import { TileSuit } from '@/models/Tile';

describe('TILE_PALETTES', () => {
  function available(bestStreak: number, highestCleared: number) {
    return Object.values(TILE_PALETTES)
      .filter(p => isPaletteUnlocked(p, { bestStreak, highestCleared }))
      .map(p => p.id).sort();
  }

  it('keeps all five original palettes available from the start', () => {
    expect(available(0, 0)).toEqual([
      'bone-wood',
      'high-contrast',
      'ivory',
      'neon',
      'retro',
    ]);
  });

  it('awards the seasons independently at the exact Daily and Parlour milestones', () => {
    const original = available(0, 0);
    const rewards = (days: number, floors: number) =>
      available(days, floors).filter(id => !original.includes(id));
    expect(rewards(1, 0)).toEqual(['spring']);
    expect(rewards(0, 1)).toEqual(['summer']);
    expect(rewards(2, 8)).toEqual(['spring', 'summer']);
    expect(rewards(3, 0)).toEqual(['autumn', 'spring']);
    expect(rewards(0, 9)).toEqual(['summer', 'winter']);
    expect(rewards(12, 9)).toHaveLength(4);
  });

  it('uses bone-wood as the default tile palette', () => {
    expect(DEFAULT_TILE_PALETTE).toBe('bone-wood');
  });

  it('every palette covers all suit colors RetroTile needs', () => {
    const requiredSuits = [
      TileSuit.BAMBOO,
      TileSuit.CHARACTER,
      TileSuit.DOT,
      TileSuit.WIND,
      TileSuit.DRAGON,
      TileSuit.FLOWER,
      TileSuit.SEASON,
    ];
    for (const palette of Object.values(TILE_PALETTES)) {
      for (const suit of requiredSuits) {
        expect(palette.suitColors[suit], `${palette.id} missing ${suit} color`).toMatch(
          /^#[0-9a-f]{6}$/i,
        );
      }
      expect(palette.faceBg).toMatch(/^#[0-9a-f]{6}$/i);
      expect(palette.stripeHeight).toBeGreaterThan(0);
    }
  });
});

describe('TABLE_FELTS', () => {
  it('exposes 5 felts including the harbour default', () => {
    expect(Object.keys(TABLE_FELTS).sort()).toEqual([
      'bamboo-mat',
      'casino-black',
      'classic-green',
      'harbour',
      'tournament-red',
    ]);
    expect(DEFAULT_TABLE_FELT).toBe('harbour');
  });

  it('every felt has a className that matches its id', () => {
    for (const felt of Object.values(TABLE_FELTS)) {
      expect(felt.className).toBe(`felt-${felt.id}`);
      expect(felt.label.length).toBeGreaterThan(0);
      expect(felt.description.length).toBeGreaterThan(0);
    }
  });
});

describe('ROSTERS', () => {
  it('exposes both the default and alternate rosters', () => {
    expect(Object.keys(ROSTERS).sort()).toEqual(['alt', 'default']);
    expect(DEFAULT_ROSTER).toBe('default');
  });

  it('default roster maps to Mei / Hana / Yuki', () => {
    expect(ROSTERS.default.seats).toEqual({ left: 'mei', top: 'hana', right: 'yuki' });
  });

  it('alt roster maps to Riko / Aki / Sora', () => {
    expect(ROSTERS.alt.seats).toEqual({ left: 'riko', top: 'aki', right: 'sora' });
  });
});

describe('lookup helpers fall back to defaults on bad input', () => {
  it('getTilePalette returns default for unknown id', () => {
    expect(getTilePalette('not-a-real-palette' as never).id).toBe('bone-wood');
    expect(getTilePalette(undefined).id).toBe('bone-wood');
    expect(getTilePalette(null).id).toBe('bone-wood');
  });

  it('getTableFelt returns harbour for unknown id', () => {
    expect(getTableFelt('not-a-felt' as never).id).toBe('harbour');
    expect(getTableFelt(undefined).id).toBe('harbour');
    expect(getTableFelt(null).id).toBe('harbour');
  });

  it('getRoster returns default for unknown id', () => {
    expect(getRoster('not-a-roster' as never).id).toBe('default');
    expect(getRoster(undefined).id).toBe('default');
    expect(getRoster(null).id).toBe('default');
  });
});
