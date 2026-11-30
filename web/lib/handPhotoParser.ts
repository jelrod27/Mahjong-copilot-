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
import { calculateScore } from '@/engine/scoring';
import { canPlayerWin } from '@/engine/winDetection';
import type { ScoringResult } from '@/engine/types';

export interface TileFaceOption {
  id: TileId;
  nameEnglish: string;
  nameChinese: string;
  group: 'bamboo' | 'character' | 'dot' | 'honor' | 'bonus';
  sampleTile: Tile;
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
export function materializeTiles(tileIds: TileId[]): Tile[] {
  const counts = new Map<TileId, number>();
  const tiles: Tile[] = [];

  for (const id of tileIds) {
    const face = FACE_MAP.get(id);
    if (!face) continue;
    const copy = (counts.get(id) ?? 0) + 1;
    const maxCopies = face.group === 'bonus' ? 1 : 4;
    if (copy > maxCopies) continue;
    counts.set(id, copy);
    tiles.push({
      ...face.sampleTile,
      id: `${id}_${copy}`,
    });
  }

  return tiles;
}

export interface ManualHandScoreInput {
  handTileIds: TileId[];
  bonusTileIds: TileId[];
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
}

/**
 * Score a 14-tile (or kong-adjusted) hand deterministically using the HK engine.
 */
export function scoreManualHand(input: ManualHandScoreInput): ManualHandScoreOutput {
  const handTiles = materializeTiles(input.handTileIds);
  const bonusTiles = materializeTiles(input.bonusTileIds);

  if (handTiles.length !== 14) {
    return {
      isValidWin: false,
      scoring: null,
      error: `Select exactly 14 hand tiles to score (currently ${handTiles.length}). Flowers and seasons count separately as bonus tiles.`,
      handTiles,
      bonusTiles,
    };
  }

  if (!canPlayerWin(handTiles, [])) {
    return {
      isValidWin: false,
      scoring: null,
      error: 'These 14 tiles do not form a valid Hong Kong Mahjong winning hand (4 sets + 1 pair, Seven Pairs, or Thirteen Orphans).',
      handTiles,
      bonusTiles,
    };
  }

  const winningTile = handTiles[handTiles.length - 1];
  const baseHand = handTiles.slice(0, -1);

  const scoring = calculateScore(baseHand, [], {
    winningTile,
    isSelfDrawn: input.isSelfDrawn,
    isConcealed: input.isConcealed,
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
  };
}
