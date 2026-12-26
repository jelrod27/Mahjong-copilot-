/**
 * Bridge between Gemini vision tile-ID extraction (or manual tile picking)
 * and the deterministic Hong Kong Mahjong scoring engine.
 */

import {
  Tile,
  TileFactory,
  TileId,
  TileType,
  WindTile,
  tileKey,
} from '@/models/Tile';
import type { MeldInfo } from '@/models/GameState';
import { calculateScore } from '@/engine/scoring';
import { canPlayerWin } from '@/engine/winDetection';
import type { ScoringResult } from '@/engine/types';

export const MAX_PHOTO_BASE64_LENGTH = 7_000_000;
export const PHOTO_TOO_LARGE = 'Image is too large. Please use a photo under 5 MB.';

export interface TileFaceOption {
  id: TileId;
  nameEnglish: string;
  nameChinese: string;
  group: 'bamboo' | 'character' | 'dot' | 'honor' | 'bonus';
  sampleTile: Tile;
}

export interface ManualExposedMeld {
  type: 'chow' | 'pung' | 'kong';
  tileIds: TileId[];
}

const ALL_TILES = TileFactory.getAllTiles();

const FACE_MAP = new Map<TileId, TileFaceOption>();
for (const tile of ALL_TILES) {
  const key = tileKey(tile);
  if (FACE_MAP.has(key)) continue;
  const group: TileFaceOption['group'] =
    tile.type === TileType.BONUS
      ? 'bonus'
      : tile.type === TileType.HONOR
        ? 'honor'
        : (tile.suit as 'bamboo' | 'character' | 'dot');
  FACE_MAP.set(key, {
    id: key,
    nameEnglish: tile.nameEnglish,
    nameChinese: tile.nameChinese,
    group,
    sampleTile: tile,
  });
}

export const ALL_TILE_FACES: TileFaceOption[] = Array.from(FACE_MAP.values());
export const ALL_TILE_IDS: TileId[] = ALL_TILE_FACES.map(f => f.id);

export function isValidTileId(id: string): id is TileId {
  return FACE_MAP.has(id as TileId);
}

/**
 * Filter arbitrary strings down to valid TileIds while enforcing physical
 * Hong Kong Mahjong tile copy limits (max 4 per non-bonus face, max 1 per flower/season).
 */
export function sanitizeTileIds(rawIds: unknown): {
  handTileIds: TileId[];
  bonusTileIds: TileId[];
} {
  if (!Array.isArray(rawIds)) {
    return { handTileIds: [], bonusTileIds: [] };
  }

  const counts = new Map<TileId, number>();
  const handTileIds: TileId[] = [];
  const bonusTileIds: TileId[] = [];

  for (const item of rawIds) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (!isValidTileId(trimmed)) continue;

    const face = FACE_MAP.get(trimmed)!;
    const maxCopies = face.group === 'bonus' ? 1 : 4;
    const seen = counts.get(trimmed) ?? 0;
    if (seen >= maxCopies) continue;

    counts.set(trimmed, seen + 1);
    if (face.group === 'bonus') {
      bonusTileIds.push(trimmed);
    } else if (handTileIds.length < 18) {
      handTileIds.push(trimmed);
    }
  }

  return { handTileIds, bonusTileIds };
}

/** Convert TileIds into unique Tile objects suitable for winDetection & scoring. */
export function materializeTiles(
  tileIds: TileId[],
  sharedCounts: Map<TileId, number> = new Map(),
): Tile[] {
  const tiles: Tile[] = [];

  for (const id of tileIds) {
    const face = FACE_MAP.get(id);
    if (!face) continue;
    const copy = (sharedCounts.get(id) ?? 0) + 1;
    const maxCopies = face.group === 'bonus' ? 1 : 4;
    if (copy > maxCopies) continue;
    sharedCounts.set(id, copy);
    tiles.push({
      ...face.sampleTile,
      id: `${id}_${copy}`,
    });
  }

  return tiles;
}

/** Validate whether 3 or 4 tiles form a legal exposed Chow, Pung, or Kong. */
export function classifyManualMeld(tileIds: TileId[]): 'chow' | 'pung' | 'kong' | null {
  if (tileIds.length !== 3 && tileIds.length !== 4) return null;
  const tiles = materializeTiles(tileIds);
  if (tiles.length !== tileIds.length) return null;
  if (tiles.some(t => t.type === TileType.BONUS)) return null;

  if (tileIds.length === 4) {
    return tileIds.every(id => id === tileIds[0]) ? 'kong' : null;
  }

  if (tileIds[0] === tileIds[1] && tileIds[1] === tileIds[2]) {
    return 'pung';
  }

  if (tiles.every(t => t.type === TileType.SUIT && t.suit === tiles[0].suit && t.number !== undefined)) {
    const nums = tiles.map(t => t.number!).sort((a, b) => a - b);
    if (nums[0] + 1 === nums[1] && nums[1] + 1 === nums[2]) {
      return 'chow';
    }
  }

  return null;
}

export interface ManualHandScoreInput {
  handTileIds: TileId[];
  bonusTileIds: TileId[];
  /** Optional exposed melds for open hands (preserved during engine decomposition). */
  exposedMelds?: ManualExposedMeld[];
  /** Index within `handTileIds` of the actual winning tile (defaults to last tile). */
  winningTileIndex?: number;
  seatWind: WindTile;
  prevailingWind: WindTile;
  isSelfDrawn: boolean;
  isConcealed: boolean;
}

export interface ManualHandScoreOutput {
  isValidWin: boolean;
  scoring: ScoringResult | null;
  error: string | null;
  handTiles: Tile[];
  bonusTiles: Tile[];
  exposedMelds: MeldInfo[];
}

/**
 * Score a winning hand deterministically using the HK engine, preserving
 * both the chosen winning tile and any declared exposed melds.
 */
export function scoreManualHand(input: ManualHandScoreInput): ManualHandScoreOutput {
  const sharedCounts = new Map<TileId, number>();
  const rawExposed = input.isConcealed ? [] : (input.exposedMelds ?? []);
  const exposedMelds: MeldInfo[] = [];

  for (const meld of rawExposed) {
    const kind = classifyManualMeld(meld.tileIds);
    if (!kind || kind !== meld.type) {
      return {
        isValidWin: false,
        scoring: null,
        error: `Exposed ${meld.type} is not a valid Hong Kong Mahjong meld.`,
        handTiles: materializeTiles(input.handTileIds),
        bonusTiles: materializeTiles(input.bonusTileIds),
        exposedMelds: [],
      };
    }
    const meldTiles = materializeTiles(meld.tileIds, sharedCounts);
    if (meldTiles.length !== meld.tileIds.length) {
      return {
        isValidWin: false,
        scoring: null,
        error: 'Tile counts exceed the 4-copy limit across concealed tiles and exposed melds.',
        handTiles: materializeTiles(input.handTileIds),
        bonusTiles: materializeTiles(input.bonusTileIds),
        exposedMelds: [],
      };
    }
    exposedMelds.push({
      type: meld.type,
      tiles: meldTiles,
      isConcealed: false,
    });
  }

  const handTiles = materializeTiles(input.handTileIds, sharedCounts);
  const bonusTiles = materializeTiles(input.bonusTileIds, sharedCounts);

  const expectedConcealedCount = 14 - exposedMelds.length * 3;
  if (handTiles.length !== expectedConcealedCount) {
    const label = exposedMelds.length > 0
      ? `Select exactly ${expectedConcealedCount} concealed tiles alongside your ${exposedMelds.length} exposed meld${exposedMelds.length > 1 ? 's' : ''} (currently ${handTiles.length}).`
      : `Select exactly 14 hand tiles to score (currently ${handTiles.length}). Flowers and seasons count separately as bonus tiles.`;
    return {
      isValidWin: false,
      scoring: null,
      error: label,
      handTiles,
      bonusTiles,
      exposedMelds,
    };
  }

  if (!canPlayerWin(handTiles, exposedMelds)) {
    return {
      isValidWin: false,
      scoring: null,
      error: 'These tiles do not form a valid Hong Kong Mahjong winning hand (4 sets + 1 pair, Seven Pairs, or Thirteen Orphans).',
      handTiles,
      bonusTiles,
      exposedMelds,
    };
  }

  const rawIdx = input.winningTileIndex ?? handTiles.length - 1;
  const winIdx = Math.max(0, Math.min(handTiles.length - 1, rawIdx));
  const winningTile = handTiles[winIdx];
  const baseHand = handTiles.filter((_, i) => i !== winIdx);
  const effectiveConcealed = input.isConcealed && exposedMelds.length === 0;

  const scoring = calculateScore(baseHand, exposedMelds, {
    winningTile,
    isSelfDrawn: input.isSelfDrawn,
    isConcealed: effectiveConcealed,
    seatWind: input.seatWind,
    prevailingWind: input.prevailingWind,
    flowers: bonusTiles,
    winMethod: input.isSelfDrawn ? 'selfDraw' : 'discard',
    isHeavenly: false,
    isEarthly: false,
  });

  return {
    isValidWin: true,
    scoring,
    error: null,
    handTiles,
    bonusTiles,
    exposedMelds,
  };
}
