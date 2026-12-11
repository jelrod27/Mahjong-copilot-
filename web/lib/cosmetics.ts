/**
 * Cosmetic preferences — tile palette, table felt, and NPC roster the
 * player has selected. Pure data: types, option lists, defaults, and
 * lookup helpers. Settings layer (settingsReducer + storageService) owns
 * persistence and UI binding.
 */

import { TileSuit } from '@/models/Tile';
import type { NpcId } from '@/content/npcs';

export type TilePaletteId = 'retro' | 'ivory' | 'neon' | 'bone-wood' | 'high-contrast'
  | 'spring' | 'summer' | 'autumn' | 'winter';

export interface CollectionProgress {
  bestStreak: number;
  highestCleared: number;
}

export interface TilePalette {
  id: TilePaletteId;
  label: string;
  description: string;
  /** Seasonal souvenirs use lifetime milestones, so a broken streak never relocks a set. */
  unlock?: { milestone: keyof CollectionProgress; target: number };
  /** Tile face background color. */
  faceBg: string;
  /** Per-suit accent color used for the symbol + top color bar. */
  suitColors: Record<string, string>;
  /** Numeric size of the suit color stripe in px (visual density). */
  stripeHeight: number;
}

export const TILE_PALETTES: Record<TilePaletteId, TilePalette> = {
  retro: {
    id: 'retro',
    label: 'Classic',
    description: 'Warm cream face with traditional suit colors.',
    faceBg: '#FFF8E1',
    suitColors: {
      [TileSuit.BAMBOO]: '#2E7D32',
      [TileSuit.CHARACTER]: '#B71C1C',
      [TileSuit.DOT]: '#1565C0',
      [TileSuit.WIND]: '#a1a1aa',
      [TileSuit.DRAGON]: '#a1a1aa',
      [TileSuit.FLOWER]: '#f5b731',
      [TileSuit.SEASON]: '#f5b731',
    },
    stripeHeight: 4,
  },
  ivory: {
    id: 'ivory',
    label: 'Classic Ivory',
    description: 'Warm bone-cream face, muted earthy suits. Traditional feel.',
    faceBg: '#f3e9d0',
    suitColors: {
      [TileSuit.BAMBOO]: '#5a7a3e',
      [TileSuit.CHARACTER]: '#a04030',
      [TileSuit.DOT]: '#3a5a82',
      [TileSuit.WIND]: '#7a6a52',
      [TileSuit.DRAGON]: '#6e564a',
      [TileSuit.FLOWER]: '#c08540',
      [TileSuit.SEASON]: '#a07050',
    },
    stripeHeight: 3,
  },
  neon: {
    id: 'neon',
    label: 'Neon Soul',
    description: 'High-saturation pinks/cyans on near-black. Mahjong-Soul-tier pop.',
    faceBg: '#1a1226',
    suitColors: {
      [TileSuit.BAMBOO]: '#37f0c0',
      [TileSuit.CHARACTER]: '#ff4d8b',
      [TileSuit.DOT]: '#7ad8ff',
      [TileSuit.WIND]: '#c490ff',
      [TileSuit.DRAGON]: '#ffd040',
      [TileSuit.FLOWER]: '#ffaad0',
      [TileSuit.SEASON]: '#ffd040',
    },
    stripeHeight: 4,
  },
  'bone-wood': {
    id: 'bone-wood',
    label: 'Bone & Wood',
    description: 'Aged ivory face with rich mahogany suits. Authentic table feel.',
    faceBg: '#ede1c4',
    suitColors: {
      [TileSuit.BAMBOO]: '#3a6634',
      [TileSuit.CHARACTER]: '#7c2d20',
      [TileSuit.DOT]: '#1f4e6e',
      [TileSuit.WIND]: '#5c4632',
      [TileSuit.DRAGON]: '#4a382c',
      [TileSuit.FLOWER]: '#a04c20',
      [TileSuit.SEASON]: '#724020',
    },
    stripeHeight: 3,
  },
  'high-contrast': {
    id: 'high-contrast',
    label: 'High Contrast',
    description: 'Maximum readability: pure white faces, colorblind-safe suit colors (Okabe-Ito).',
    faceBg: '#ffffff',
    suitColors: {
      // Okabe-Ito palette: distinguishable across the common color-vision deficiencies
      [TileSuit.BAMBOO]: '#009e73',
      [TileSuit.CHARACTER]: '#d55e00',
      [TileSuit.DOT]: '#0072b2',
      [TileSuit.WIND]: '#000000',
      [TileSuit.DRAGON]: '#000000',
      [TileSuit.FLOWER]: '#cc79a7',
      [TileSuit.SEASON]: '#e69f00',
    },
    stripeHeight: 6,
  },
  spring: {
    id: 'spring',
    label: 'Spring Blossom',
    description: 'Blush porcelain with plum and jade stripes.',
    unlock: { milestone: 'bestStreak', target: 1 },
    faceBg: '#ffe0e9',
    suitColors: {
      [TileSuit.BAMBOO]: '#09593b',
      [TileSuit.CHARACTER]: '#93204e',
      [TileSuit.DOT]: '#314787',
      [TileSuit.WIND]: '#59334c',
      [TileSuit.DRAGON]: '#831535',
      [TileSuit.FLOWER]: '#87275c',
      [TileSuit.SEASON]: '#632053',
    },
    stripeHeight: 4,
  },
  summer: {
    id: 'summer',
    label: 'Summer Ferry',
    description: 'Sea glass and the green of the Star Ferry.',
    unlock: { milestone: 'highestCleared', target: 1 },
    faceBg: '#c7f5e2',
    suitColors: {
      [TileSuit.BAMBOO]: '#005137',
      [TileSuit.CHARACTER]: '#9c2031',
      [TileSuit.DOT]: '#104081',
      [TileSuit.WIND]: '#174951',
      [TileSuit.DRAGON]: '#642e5a',
      [TileSuit.FLOWER]: '#872846',
      [TileSuit.SEASON]: '#783c12',
    },
    stripeHeight: 4,
  },
  autumn: {
    id: 'autumn',
    label: 'Autumn Lanterns',
    description: 'Amber faces striped in vermilion and midnight blue.',
    unlock: { milestone: 'bestStreak', target: 3 },
    faceBg: '#ffda96',
    suitColors: {
      [TileSuit.BAMBOO]: '#244f21',
      [TileSuit.CHARACTER]: '#8e1723',
      [TileSuit.DOT]: '#203668',
      [TileSuit.WIND]: '#4e342e',
      [TileSuit.DRAGON]: '#763314',
      [TileSuit.FLOWER]: '#6a244a',
      [TileSuit.SEASON]: '#772415',
    },
    stripeHeight: 4,
  },
  winter: {
    id: 'winter',
    label: 'Winter Moon',
    description: 'Frosted blue with indigo and cranberry accents.',
    unlock: { milestone: 'highestCleared', target: 9 },
    faceBg: '#d9edff',
    suitColors: {
      [TileSuit.BAMBOO]: '#065341',
      [TileSuit.CHARACTER]: '#952344',
      [TileSuit.DOT]: '#283683',
      [TileSuit.WIND]: '#313653',
      [TileSuit.DRAGON]: '#64255b',
      [TileSuit.FLOWER]: '#722d58',
      [TileSuit.SEASON]: '#482680',
    },
    stripeHeight: 4,
  },
};

export function isPaletteUnlocked(palette: TilePalette, progress: CollectionProgress): boolean {
  const { unlock } = palette;
  return !unlock || progress[unlock.milestone] >= unlock.target;
}

export const DEFAULT_TILE_PALETTE: TilePaletteId = 'bone-wood';

export function getTilePalette(id: TilePaletteId | undefined | null): TilePalette {
  if (!id || !(id in TILE_PALETTES)) return TILE_PALETTES[DEFAULT_TILE_PALETTE];
  return TILE_PALETTES[id];
}

/* ─────────────────────────────────────────
   Table felts
   ───────────────────────────────────────── */

export type TableFeltId = 'harbour' | 'classic-green' | 'tournament-red' | 'casino-black' | 'bamboo-mat';

export interface TableFelt {
  id: TableFeltId;
  label: string;
  description: string;
  /** CSS class applied to the GameBoard root in addition to game-table-felt. */
  className: string;
}

export const TABLE_FELTS: Record<TableFeltId, TableFelt> = {
  harbour: {
    id: 'harbour',
    label: 'Harbour at dusk',
    description: 'Midnight indigo felt with a warm copper rail.',
    className: 'felt-harbour',
  },
  'classic-green': {
    id: 'classic-green',
    label: 'Classic Green',
    description: 'Deep jade-green felt for players who want the traditional look.',
    className: 'felt-classic-green',
  },
  'tournament-red': {
    id: 'tournament-red',
    label: 'Tournament Red',
    description: 'Crimson felt with a warm gold rim. High-stakes vibe.',
    className: 'felt-tournament-red',
  },
  'casino-black': {
    id: 'casino-black',
    label: 'Casino Black',
    description: 'Inky charcoal with a cool neon rim. Vegas after dark.',
    className: 'felt-casino-black',
  },
  'bamboo-mat': {
    id: 'bamboo-mat',
    label: 'Bamboo Mat',
    description: 'Warm woven bamboo on a wood rail. A Hong Kong parlour tabletop.',
    className: 'felt-bamboo-mat',
  },
};

export const DEFAULT_TABLE_FELT: TableFeltId = 'harbour';

export function getTableFelt(id: TableFeltId | undefined | null): TableFelt {
  if (!id || !(id in TABLE_FELTS)) return TABLE_FELTS[DEFAULT_TABLE_FELT];
  return TABLE_FELTS[id];
}

/* ─────────────────────────────────────────
   Roster ids
   ───────────────────────────────────────── */

export type RosterId = 'default' | 'alt';

export interface RosterMeta {
  id: RosterId;
  label: string;
  description: string;
  /** Which NPC ids fill the left/top/right seats for this roster. */
  seats: { left: NpcId; top: NpcId; right: NpcId };
}

export const ROSTERS: Record<RosterId, RosterMeta> = {
  default: {
    id: 'default',
    label: 'Original Crew',
    description: 'Mei, Hana, and Yuki — the cast you know.',
    seats: { left: 'mei', top: 'hana', right: 'yuki' },
  },
  alt: {
    id: 'alt',
    label: 'Night Shift',
    description: 'Riko, Aki, and Sora — a fresh table to read.',
    seats: { left: 'riko', top: 'aki', right: 'sora' },
  },
};

export const DEFAULT_ROSTER: RosterId = 'default';

export function getRoster(id: RosterId | undefined | null): RosterMeta {
  if (!id || !(id in ROSTERS)) return ROSTERS[DEFAULT_ROSTER];
  return ROSTERS[id];
}
