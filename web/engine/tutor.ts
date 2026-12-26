/**
 * Tutor Engine — provides strategic advice, tile classifications, and tenpai detection.
 */

import { Tile, TileType, TileSuit, DragonTile, tileKey } from '@/models/Tile';
import { GameState, MeldInfo } from '@/models/GameState';
import { AvailableClaim, TutorAdvice, TileClassification, TileColor } from './types';
import { calculateShanten, canPlayerWin, ALL_TILE_PROTOTYPES } from './winDetection';
import { tileDiscardPriority, tileDangerScore, isSafeTile, countVisibleTiles } from './ai/aiUtils';
import { getBestClaimSubmission } from './claiming';

/** All 34 unique tile types for tenpai wait calculation */
const ALL_TILE_TYPES: Tile[] = ALL_TILE_PROTOTYPES;

/**
 * Get the best move advice for the current player.
 */
export function getTutorAdvice(
  gameState: GameState,
  playerIndex: number,
  availableClaims: AvailableClaim[] = [],
): TutorAdvice | null {
  const player = gameState.players[playerIndex];

  // 1. Claim Phase Advice
  if (gameState.turnPhase === 'claim' && availableClaims.length > 0) {
    return buildClaimAdvice(gameState, availableClaims);
  }

  // 2. Discard Phase Advice
  if (gameState.turnPhase === 'discard' && gameState.currentPlayerIndex === playerIndex) {
    return buildDiscardAdvice(gameState, player.hand, playerIndex);
  }

  return null;
}

function buildClaimAdvice(gameState: GameState, availableClaims: AvailableClaim[]): TutorAdvice {
  const best = getBestClaimSubmission(availableClaims);
  if (!best) {
    return { type: 'claim', message: 'No claims available — press PASS.' };
  }

  const tile = gameState.lastDiscardedTile;
  let message: string;

  switch (best.claimType) {
    case 'win':
      message = 'This tile completes your hand — declare Mahjong!';
      break;
    case 'kong':
      message = buildMeldAdviceMessage('Kong (four of a kind)', tile);
      break;
    case 'pung':
      message = buildMeldAdviceMessage('Pung (three of a kind)', tile);
      break;
    case 'chow':
      message = 'You can take this tile as a Chow (sequence). This will expose your meld.';
      break;
    default:
      message = 'Press CLAIM to take the highlighted discard.';
  }

  return { type: 'claim', message };
}

function buildMeldAdviceMessage(meldName: string, tile: Tile | undefined): string {
  if (!tile) return `You can claim this as a ${meldName}. Press CLAIM.`;

  if (tile.suit === TileSuit.DRAGON) {
    const name = tile.dragon === DragonTile.RED ? 'Red' : tile.dragon === DragonTile.GREEN ? 'Green' : 'White';
    return `Claim this ${name} Dragon as a ${meldName} — worth 1 faan!`;
  }
  if (tile.suit === TileSuit.WIND) {
    return `Claim this ${tile.wind} Wind as a ${meldName}. If it matches your seat wind, it's worth 1 faan!`;
  }
  return `You can take this as a ${meldName}. Press CLAIM.`;
}

interface ScoredTile {
  tile: Tile;
  shanten: number;
  score: number;
  reason: string;
}

function buildDiscardAdvice(
  gameState: GameState,
  hand: Tile[],
  playerIndex: number,
): TutorAdvice | null {
  // Check if player can win (accounting for exposed melds)
  const melds = gameState.players[playerIndex].melds;
  if (canPlayerWin(hand, melds)) {
    return {
      type: 'general',
      message: "You have a winning hand! Press [ WIN! ] to claim victory.",
    };
  }

  const nonBonus = hand.filter(t => t.type !== TileType.BONUS);
  if (nonBonus.length === 0) return null;

  const currentShanten = calculateShanten(nonBonus, melds);

  // Built once for the whole scan: the state is unchanged across candidates,
  // and this map used to be rebuilt twice per tile on the main thread inside a
  // React effect.
  const visible = countVisibleTiles(gameState, playerIndex);

  // Discarding either copy leaves the same faces. Share only the shanten
  // calculation so each physical tile still gets its own classification.
  const shantenByFace = new Map<string, number>();
  const scores: ScoredTile[] = nonBonus.map(tile => {
    const face = tileKey(tile);
    let shanten = shantenByFace.get(face);
    if (shanten === undefined) {
      shanten = calculateShanten(nonBonus.filter(t => t.id !== tile.id), melds);
      shantenByFace.set(face, shanten);
    }
    const danger = tileDangerScore(tile, gameState, playerIndex, visible);
    const priority = tileDiscardPriority(tile);
    const safe = isSafeTile(tile, gameState, playerIndex, visible);

    let score = shanten * 100 + danger * 5 - priority * 2;
    if (safe) score -= 20;

    const reason = explainTileForDiscard(tile, hand, gameState, playerIndex, safe);

    return { tile, shanten, score, reason };
  });

  // Sort: lowest score is best to discard
  scores.sort((a, b) => a.score - b.score);
  const best = scores[0];

  // Classify tiles
  const tileClassifications = classifyTiles(scores);

  // Tenpai on the current hand, or after the suggested discard (post-draw)
  const handAfterBest = nonBonus.filter(t => t.id !== best.tile.id);
  // `findTenpaiWaits` appends a prototype tile and asks `canPlayerWin`, which
  // accepts exactly 14 effective tiles — so it must be handed a hand of 13.
  // Mid-turn the player holds 14 (drawn, and still owing a discard), and
  // passing that through unchanged made every prototype fail the count check,
  // so the panel announced "Waiting for:" with nothing after the colon.
  const meldTileCount = melds.reduce((sum, m) => sum + Math.min(m.tiles.length, 3), 0);
  const isReadyHand = (tiles: Tile[]) => tiles.length + meldTileCount === 13;

  const tenpaiHand = currentShanten === 0 && isReadyHand(nonBonus) ? nonBonus
    : best.shanten === 0 && isReadyHand(handAfterBest) ? handAfterBest
    : null;
  if (tenpaiHand) {
    const waits = findTenpaiWaits(tenpaiHand, melds);
    const waitNames = waits.map(t => t.nameEnglish);
    return {
      type: 'discard',
      message: `TENPAI! One tile away from winning! Waiting for: ${waitNames.join(', ')}`,
      suggestedTileId: best.tile.id,
      tileClassifications,
      isTenpai: true,
      tenpaiWaits: waitNames,
    };
  }

  const closingNote =
    Math.min(currentShanten, best.shanten) <= 1
      ? ' Your hand stays close to winning.'
      : ' Your hand stays the same distance from winning.';

  return {
    type: 'discard',
    message: `Discard ${best.tile.nameEnglish}: ${best.reason}${closingNote}`,
    suggestedTileId: best.tile.id,
    tileClassifications,
  };
}

/**
 * Build a concrete, beginner-readable reason for why a specific tile is a
 * candidate for discard. Reasons reference the hand's actual shape — pairs,
 * adjacent sequence partners, honor value relative to seat/prevailing wind —
 * instead of vague "distance from winning" copy. PRD GAME-04 acceptance.
 *
 * Returned phrase starts with lowercase and contains no trailing period so
 * the caller can compose it into "Discard {name}: {reason}{closingNote}".
 */
function explainTileForDiscard(
  tile: Tile,
  hand: Tile[],
  gameState: GameState,
  playerIndex: number,
  safe: boolean,
): string {
  const key = tileKey(tile);
  const sameKeyCount = hand.filter(t => tileKey(t) === key).length;
  const player = gameState.players[playerIndex];

  if (sameKeyCount >= 3) {
    return 'this completes a pung in your hand — keep it';
  }
  if (sameKeyCount === 2) {
    return 'this forms a pair — could grow into a pung if you draw or claim a third';
  }

  if (tile.type === TileType.HONOR) {
    if (tile.suit === TileSuit.DRAGON) {
      return 'this is an isolated dragon — discarding loses dragon-pung potential, which would score fan';
    }
    if (tile.suit === TileSuit.WIND) {
      const isSeat = tile.wind === player.seatWind;
      const isPrev = tile.wind === gameState.prevailingWind;
      if (isSeat && isPrev) {
        return 'this is both your seat wind and the prevailing wind — a pung would score double fan';
      }
      if (isSeat) {
        return 'this is your seat wind — a pung would score fan';
      }
      if (isPrev) {
        return 'this is the prevailing wind — a pung would score fan';
      }
      return safe
        ? 'this wind matches neither your seat nor the prevailing wind, and many copies are already visible — a safe discard'
        : "this wind matches neither your seat nor the prevailing wind, so a pung of it can't score fan";
    }
  }

  if (tile.type === TileType.SUIT && tile.number !== undefined) {
    const num = tile.number;
    const otherSameSuit = hand.filter(
      t => t.id !== tile.id && t.suit === tile.suit && t.number !== undefined,
    );
    const hasAdjacent = otherSameSuit.some(t => Math.abs((t.number ?? 0) - num) === 1);
    const hasGap = otherSameSuit.some(t => Math.abs((t.number ?? 0) - num) === 2);

    if (hasAdjacent) {
      return 'this sits next to another tile in your hand — it could complete a sequence (chow)';
    }
    if (hasGap) {
      return 'this is two away from another suit tile — it could fill a gap in a sequence';
    }
    return safe
      ? "this doesn't pair with anything and doesn't fit into a sequence, and many copies are already visible — a safe discard"
      : "this doesn't pair with anything in your hand and doesn't fit into a sequence";
  }

  return 'this is loosely connected to your hand';
}

function classifyTiles(scores: ScoredTile[]): TileClassification[] {
  if (scores.length === 0) return [];

  const sorted = [...scores].sort((a, b) => a.score - b.score);
  const bestScore = sorted[0].score;
  const worstScore = sorted[sorted.length - 1].score;
  const range = worstScore - bestScore || 1;

  return scores.map(s => {
    const normalized = (s.score - bestScore) / range; // 0 = best discard, 1 = worst discard (keep)
    let color: TileColor;
    // These colours are read through the legend under the hand, which says
    // green "Good — strong discard", orange "OK — neutral", red "Keep — useful
    // tile". The scale runs the other way: `normalized` 0 is the *lowest*
    // score, which is `best` — the tile this very function's caller names as
    // `suggestedTileId`. Assigning red there told the player to keep the one
    // tile the tutor was telling them to throw, and green on their best tile.
    if (normalized < 0.25) color = 'green';        // recommended discard
    else if (normalized < 0.55) color = 'orange';  // neutral
    else color = 'red';                            // useful — keep it
    return { tileId: s.tile.id, color };
  });
}

function findTenpaiWaits(hand: Tile[], melds: MeldInfo[]): Tile[] {
  const waits: Tile[] = [];
  for (const testTile of ALL_TILE_TYPES) {
    const testHand = [...hand, testTile];
    if (canPlayerWin(testHand, melds)) {
      waits.push(testTile);
    }
  }
  return waits;
}
