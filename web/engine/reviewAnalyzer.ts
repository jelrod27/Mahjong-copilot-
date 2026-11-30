/**
 * Post-hand review analyzer for teacher mode.
 * Analyzes the completed hand and turn history to identify good plays,
 * mistakes, and structured facts for optional Uncle Gam coaching.
 * Pure function — no side effects.
 */

import { GameState, PlayerAction } from '@/models/GameState';
import { TileType } from '@/models/Tile';
import { ScoringResult } from './types';
import { calculateShanten } from './winDetection';

export interface ReviewInsight {
  type: 'good' | 'mistake' | 'info';
  message: string;
}

export interface HandReviewSummary {
  outcome: 'won' | 'lost' | 'draw';
  winnerName: string | null;
  isSelfDrawn: boolean;
  dealtIn: boolean;
  winningTileName: string | null;
  seatWind: string;
  prevailingWind: string;
  playerHandTiles: string[];
  playerExposedMelds: string[];
  playerDiscards: string[];
  flowerCount: number;
  passedClaimCount: number;
  totalTurns: number;
  finalShanten: number | null;
  scoring: {
    totalFan: number;
    totalPoints: number;
    handName?: string;
    fans: Array<{ name: string; fan: number }>;
  } | null;
  deterministicInsights: ReviewInsight[];
}

/**
 * Analyze a completed hand's performance for a specific player.
 * Returns up to 5 key deterministic insights.
 */
export function analyzeHandPerformance(
  gameState: GameState,
  playerIndex: number,
): ReviewInsight[] {
  const insights: ReviewInsight[] = [];
  const player = gameState.players[playerIndex];
  if (!player) return insights;

  const playerId = player.id;
  const history = gameState.turnHistory;

  // 1. Check if the player won
  if (gameState.winnerId === playerId) {
    const method = gameState.isSelfDrawn ? 'self-drawn win' : 'claimed discard win';
    insights.push({ type: 'good', message: `You won this hand with a ${method}!` });
  }

  // 2. Count successful exposed claims
  const exposedMelds = player.melds.filter(m => !m.isConcealed);
  if (exposedMelds.length > 0) {
    insights.push({
      type: 'good',
      message: `You successfully claimed ${exposedMelds.length} meld${exposedMelds.length > 1 ? 's' : ''} from discards.`,
    });
  }

  // 3. Check if a discard fed the winning tile
  const dealtIn = Boolean(
    gameState.winnerId &&
    gameState.winnerId !== playerId &&
    !gameState.isSelfDrawn &&
    gameState.winningTile &&
    gameState.lastDiscardedBy === playerId,
  );
  if (dealtIn && gameState.winningTile) {
    insights.push({
      type: 'mistake',
      message: `Your discard of ${gameState.winningTile.nameEnglish} was claimed for the win. Watch for dangerous tiles!`,
    });
  }

  // 4. Analyze turn history: concealed discipline & late-hand middle discards
  const playerHistory = history.filter(t => t.playerId === playerId);
  const passedCount = playerHistory.filter(t => t.action === PlayerAction.PASS).length;
  if (passedCount >= 3 && exposedMelds.length === 0) {
    insights.push({
      type: 'info',
      message: `You passed ${passedCount} claim windows and kept your hand concealed (+1 fan if you win concealed).`,
    });
  }

  // 5. Analyze discard patterns
  const playerDiscards = gameState.playerDiscards[playerId] ?? [];
  if (playerDiscards.length > 0) {
    const earlyDiscards = playerDiscards.slice(0, 4);
    const honorDiscards = earlyDiscards.filter(t => t.type === TileType.HONOR);
    if (honorDiscards.length >= 2) {
      insights.push({
        type: 'info',
        message: `You discarded ${honorDiscards.length} honors early — good for building suit-based hands.`,
      });
    }

    // Check late middle-tile discard risk when wall ran low and another seat won by discard
    if (dealtIn && gameState.wall.length <= 24) {
      const tile = gameState.winningTile;
      if (tile?.type === TileType.SUIT && tile.number !== undefined && tile.number >= 4 && tile.number <= 6) {
        insights.push({
          type: 'mistake',
          message: `Discarding a middle tile (${tile.nameEnglish}) late in the wall carries high deal-in risk — prefer safe repeats when opponents have melds.`,
        });
      }
    }
  }

  // 6. Final hand progress when the player did not win
  if (gameState.winnerId !== playerId) {
    const nonBonus = player.hand.filter(t => t.type !== TileType.BONUS);
    if (nonBonus.length >= 1) {
      const shanten = calculateShanten(nonBonus, player.melds);
      if (shanten === 0) {
        insights.push({
          type: 'good',
          message: 'You reached tenpai (one tile away from winning) — your tile efficiency was on track.',
        });
      } else if (shanten >= 3 && playerDiscards.length >= 6) {
        insights.push({
          type: 'info',
          message: `Your hand finished ${shanten} tiles from tenpai — focus early discards on isolated terminals and lone winds.`,
        });
      }
    }
  }

  // 7. Check if the hand was a draw
  if (!gameState.winnerId) {
    const flowers = player.flowers;
    if (flowers.length >= 2) {
      insights.push({
        type: 'info',
        message: `Draw game, but you collected ${flowers.length} bonus tiles for extra fan next time.`,
      });
    } else {
      insights.push({
        type: 'info',
        message: 'Draw game — the wall was exhausted before anyone could win.',
      });
    }
  }

  return insights.slice(0, 5);
}

/**
 * Build a seat-safe structured summary of a completed hand for post-hand coaching.
 * Includes only the target seat's hand, public melds/discards, and scoring outcome
 * (never leaks other players' concealed tiles).
 */
export function buildHandReviewSummary(
  gameState: GameState,
  playerIndex: number,
  scoringResult: ScoringResult | null,
): HandReviewSummary | null {
  const player = gameState.players[playerIndex];
  if (!player) return null;

  const winner = gameState.winnerId
    ? gameState.players.find(p => p.id === gameState.winnerId) ?? null
    : null;

  const outcome: HandReviewSummary['outcome'] = !winner
    ? 'draw'
    : winner.id === player.id
      ? 'won'
      : 'lost';

  const dealtIn = Boolean(
    outcome === 'lost' &&
    !gameState.isSelfDrawn &&
    gameState.lastDiscardedBy === player.id,
  );

  const nonBonus = player.hand.filter(t => t.type !== TileType.BONUS);
  const finalShanten = nonBonus.length >= 1
    ? calculateShanten(nonBonus, player.melds)
    : null;

  const passedClaimCount = gameState.turnHistory.filter(
    t => t.playerId === player.id && t.action === PlayerAction.PASS,
  ).length;

  return {
    outcome,
    winnerName: winner?.name ?? null,
    isSelfDrawn: Boolean(gameState.isSelfDrawn),
    dealtIn,
    winningTileName: gameState.winningTile?.nameEnglish ?? null,
    seatWind: player.seatWind,
    prevailingWind: gameState.prevailingWind,
    playerHandTiles: nonBonus.map(t => t.nameEnglish),
    playerExposedMelds: player.melds
      .filter(m => !m.isConcealed)
      .map(m => `${m.type}: ${m.tiles.map(t => t.nameEnglish).join(', ')}`),
    playerDiscards: (gameState.playerDiscards[player.id] ?? []).map(t => t.nameEnglish),
    flowerCount: player.flowers.length,
    passedClaimCount,
    totalTurns: gameState.turnHistory.length,
    finalShanten,
    scoring: scoringResult
      ? {
          totalFan: scoringResult.totalFan,
          totalPoints: scoringResult.totalPoints,
          handName: scoringResult.handName,
          fans: scoringResult.fans.map(f => ({ name: f.name, fan: f.fan })),
        }
      : null,
    deterministicInsights: analyzeHandPerformance(gameState, playerIndex),
  };
}
