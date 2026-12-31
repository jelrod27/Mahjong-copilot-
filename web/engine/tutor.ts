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
  canDeclareWin?: boolean,
): TutorAdvice | null {
  const player = gameState.players[playerIndex];

  // 1. Claim Phase Advice
  if (gameState.turnPhase === 'claim' && availableClaims.length > 0) {
    return buildClaimAdvice(gameState, availableClaims);
  }

  // 2. Discard Phase Advice
  if (gameState.turnPhase === 'discard' && gameState.currentPlayerIndex === playerIndex) {
    return buildDiscardAdvice(gameState, player.hand, playerIndex, canDeclareWin);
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
}

function buildDiscardAdvice(
  gameState: GameState,
  hand: Tile[],
  playerIndex: number,
  canDeclareWin?: boolean,
): TutorAdvice | null {
  // The live controller also knows whether the table’s faan minimum is met.
  const melds = gameState.players[playerIndex].melds;
  if (canDeclareWin ?? canPlayerWin(hand, melds)) {
    return {
      type: 'general',
      message: "You have a winning hand! Choose Mahjong to win.",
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

    return { tile, shanten, score };
  });

  // Sort: lowest score is best to discard
  scores.sort((a, b) => a.score - b.score);
  const best = scores[0];

  // Classify tiles
  const tileClassifications = classifyTiles(scores);

  // Tenpai on the current hand, or after the suggested discard (post-draw)
  const handAfterBest = nonBonus.filter(t => t.id !== best.tile.id);
  // Two physical copies of the same face are the same discard decision.
  const tie = scores.find(s => s.score === best.score && tileKey(s.tile) !== tileKey(best.tile));
  const tieNote = tie ? ` ${tie.tile.nameEnglish} is equally good.` : '';
  const suggestion = `Discard ${best.tile.nameEnglish}.`;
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
  const waitNames = tenpaiHand ? findTenpaiWaits(tenpaiHand, melds).map(t => t.nameEnglish) : [];
  if (waitNames.length) {
    const waitText = waitNames.length > 3
      ? `${waitNames.slice(0, 2).join(', ')} or ${waitNames.length - 2} other tiles`
      : waitNames.join(' or ');
    const ready = `You are one tile away. Wait for ${waitText}.`;
    return {
      type: 'discard',
      message: tenpaiHand === handAfterBest ? `${suggestion} ${ready}${tieNote}` : ready,
      suggestedTileId: best.tile.id,
      tileClassifications,
      isTenpai: true,
      tenpaiWaits: waitNames,
    };
  }

  return {
    type: 'discard',
    message: `${suggestion} ${explainDiscard(best.tile, handAfterBest)}${tieNote}`,
    suggestedTileId: best.tile.id,
    tileClassifications,
  };
}

// Describe one group that can still be made after this exact copy leaves.
// A run containing a remaining copy explains why breaking a pair can work.
function explainDiscard(tile: Tile, remaining: Tile[]): string {
  const copies = remaining.filter(t => tileKey(t) === tileKey(tile)).length;
  if (copies === 3) return 'You still have three matching tiles for a pung.';
  if (copies === 2) return 'You give up a pung but keep a pair.';

  const runs = remaining.filter(t => t.type === TileType.SUIT && [1, 2].every(step =>
    remaining.some(other => other.suit === t.suit && other.number === t.number! + step),
  ));
  const nearby = tile.type === TileType.SUIT && remaining.some(t => t.suit === tile.suit && t.number !== undefined &&
    tile.number !== undefined && Math.abs(t.number - tile.number) <= 2);
  const run = runs.find(t => t.suit === tile.suit && tile.number !== undefined &&
    t.number! <= tile.number && t.number! + 2 >= tile.number) ??
    runs.find(t => t.suit === tile.suit) ?? runs[0];
  const pair = remaining.find((t, i) => remaining.some((other, j) => j > i && tileKey(other) === tileKey(t)));
  const group = run ? `the ${run.number}–${run.number! + 1}–${run.number! + 2} ${run.suit} run`
    : pair ? `a pair of ${pair.nameEnglish} tiles` : null;

  if (copies === 1) {
    return group ? `You split a pair but keep ${group}.` : 'You split a pair and keep one copy for a new group.';
  }
  if (!nearby) {
    if (group) return `This tile is isolated. You keep ${group}.`;
    return tile.type === TileType.HONOR ? 'It has no match and cannot form a run.'
      : 'It has no match or nearby number in its suit.';
  }
  if (group) return `You lose a possible run but keep ${group}.`;
  return 'You give up a possible run. Look for a pair or a new run on the next draw.';
}

function classifyTiles(scores: ScoredTile[]): TileClassification[] {
  const bestScore = scores[0].score;
  const worstScore = scores[scores.length - 1].score;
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
