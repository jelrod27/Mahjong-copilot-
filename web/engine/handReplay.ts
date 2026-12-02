/**
 * Deterministic visual hand replay builder.
 * Reconstructs per-turn board snapshots and shanten turning points from
 * `(seed, actionLog)` using the pure turnManager state machine.
 * Zero React, DOM, or network dependencies.
 */

import {
  ActionLogEntry,
  GamePhase,
  GameState,
  MeldInfo,
} from '@/models/GameState';
import { Tile, TileType } from '@/models/Tile';
import { initializeGame, applyAction } from './turnManager';
import { calculateShanten } from './winDetection';
import type { GameAction } from './types';

export interface ReplayTurningPoint {
  frameIndex: number;
  kind: 'shantenDrop' | 'tenpai' | 'win';
  label: string;
}

export interface ReplayFrame {
  index: number;
  turnNumber: number;
  actorId: string;
  actorName: string;
  actionSummary: string;
  tile?: Tile;
  viewerHand: Tile[];
  viewerMelds: MeldInfo[];
  recentDiscards: Tile[];
  wallRemaining: number;
  viewerShanten: number;
  shantenDelta: number;
  turningPoint?: ReplayTurningPoint;
}

export interface VisualReplay {
  frames: ReplayFrame[];
  turningPoints: ReplayTurningPoint[];
}

function reconstructAction(state: GameState, entry: ActionLogEntry): GameAction | null {
  const player = state.players.find(p => p.id === entry.playerId);
  if (!player) return null;

  switch (entry.type) {
    case 'DRAW':
      return { type: 'DRAW' };
    case 'PASS':
      return { type: 'PASS' };
    case 'DECLARE_WIN':
      return { type: 'DECLARE_WIN' };
    case 'DISCARD': {
      const tile = player.hand.find(t => t.id === entry.tileId);
      return tile ? { type: 'DISCARD', tile } : null;
    }
    case 'DECLARE_KONG': {
      const tile = player.hand.find(t => t.id === entry.tileId);
      return tile ? { type: 'DECLARE_KONG', tile } : null;
    }
    case 'CLAIM': {
      const tilesFromHand: Tile[] = [];
      for (const id of entry.tileIds) {
        const found = player.hand.find(t => t.id === id);
        if (!found) return null;
        tilesFromHand.push(found);
      }
      return { type: 'CLAIM', claimType: entry.claimType, tilesFromHand };
    }
  }
}

function viewerShantenOf(state: GameState, viewerId: string): number {
  const player = state.players.find(p => p.id === viewerId);
  if (!player) return 8;
  const nonBonus = player.hand.filter(t => t.type !== TileType.BONUS);
  if (nonBonus.length === 0) return 8;
  return calculateShanten(nonBonus, player.melds);
}

function findResolvedMeldPlayer(
  prevState: GameState,
  nextState: GameState,
): { playerId: string; playerName: string; meld: MeldInfo } | null {
  for (let i = 0; i < nextState.players.length; i++) {
    const prevPlayer = prevState.players[i];
    const nextPlayer = nextState.players[i];
    if (!prevPlayer || !nextPlayer) continue;

    if (nextPlayer.melds.length > prevPlayer.melds.length) {
      const meld = nextPlayer.melds[nextPlayer.melds.length - 1];
      return { playerId: nextPlayer.id, playerName: nextPlayer.name, meld };
    }

    // Add-to-pung deferred kong upgrades an existing pung meld to kong in place
    for (let m = 0; m < nextPlayer.melds.length; m++) {
      if (prevPlayer.melds[m]?.type === 'pung' && nextPlayer.melds[m]?.type === 'kong') {
        return { playerId: nextPlayer.id, playerName: nextPlayer.name, meld: nextPlayer.melds[m] };
      }
    }
  }
  return null;
}

function describeEntry(entry: ActionLogEntry, tile: Tile | undefined): string {
  const name = tile?.nameEnglish;
  switch (entry.type) {
    case 'DISCARD':
      return name ? `discarded ${name}` : 'discarded a tile';
    case 'DECLARE_KONG':
      return name ? `declared kong with ${name}` : 'declared kong';
    case 'DECLARE_WIN':
      return name ? `won self-drawn with ${name}` : 'declared self-drawn Mahjong';
    case 'CLAIM':
      if (entry.claimType === 'win') {
        return name ? `claimed ${name} for Mahjong` : 'claimed discard for Mahjong';
      }
      return name ? `claimed ${entry.claimType} with ${name}` : `claimed ${entry.claimType}`;
    default:
      return entry.type.toLowerCase();
  }
}

/**
 * Rebuild turn-by-turn board frames for a completed hand.
 * Returns `null` if the state lacks a seed or actionLog (e.g. legacy saves),
 * or if any action cannot be reconstructed completely, allowing callers to
 * fall back cleanly to `turnHistory`.
 */
export function buildVisualReplay(
  finishedState: GameState,
  viewerPlayerId: string,
): VisualReplay | null {
  if (!finishedState.seed || !finishedState.actionLog || finishedState.actionLog.length === 0) {
    return null;
  }

  const dealerIndex = Math.max(0, finishedState.players.findIndex(p => p.isDealer));
  const aiPlayers = finishedState.players
    .map((p, index) => (p.isAI ? { index, difficulty: p.aiDifficulty ?? 'medium', personality: p.aiPersonality } : null))
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  let state = initializeGame({
    playerNames: finishedState.players.map(p => p.name),
    aiPlayers,
    humanPlayerId: finishedState.players[0]?.id ?? viewerPlayerId,
    variant: finishedState.variant,
    dealerIndex,
    seatWinds: finishedState.players.map(p => p.seatWind),
    prevailingWind: finishedState.prevailingWind,
    turnTimeLimit: finishedState.turnTimeLimit,
    minFaan: finishedState.minFaan,
    seed: finishedState.seed,
  });

  // Preserve exact player IDs in case non-default IDs were used in tests/fixtures
  if (state.players.some((p, i) => p.id !== finishedState.players[i]?.id)) {
    const idMap = new Map(state.players.map((p, i) => [p.id, finishedState.players[i].id]));
    state = {
      ...state,
      players: state.players.map((p, i) => ({ ...p, id: finishedState.players[i].id })),
      playerDiscards: Object.fromEntries(
        Object.entries(state.playerDiscards).map(([k, v]) => [idMap.get(k) ?? k, v]),
      ),
    };
  }

  const frames: ReplayFrame[] = [];
  const turningPoints: ReplayTurningPoint[] = [];

  const initialViewer = state.players.find(p => p.id === viewerPlayerId) ?? state.players[0];
  let prevShanten = viewerShantenOf(state, initialViewer.id);
  let reachedTenpai = prevShanten === 0;

  frames.push({
    index: 0,
    turnNumber: 0,
    actorId: state.players[dealerIndex]?.id ?? initialViewer.id,
    actorName: state.players[dealerIndex]?.name ?? 'Dealer',
    actionSummary: 'Opening deal',
    viewerHand: [...initialViewer.hand],
    viewerMelds: [...initialViewer.melds],
    recentDiscards: [],
    wallRemaining: state.wall.length,
    viewerShanten: prevShanten,
    shantenDelta: 0,
  });

  let meaningfulTurn = 0;

  for (const entry of finishedState.actionLog) {
    const action = reconstructAction(state, entry);
    if (!action) return null;

    const prevState = state;
    const actor = prevState.players.find(p => p.id === entry.playerId);
    const actedTile =
      action.type === 'DISCARD' || action.type === 'DECLARE_KONG'
        ? action.tile
        : action.type === 'CLAIM'
          ? prevState.lastDiscardedTile
          : action.type === 'DECLARE_WIN'
            ? prevState.lastDrawnTile
            : undefined;

    const next = applyAction(prevState, entry.playerId, action);
    if (!next) return null;
    state = next;

    const transitionedToWin =
      prevState.phase !== GamePhase.FINISHED &&
      state.phase === GamePhase.FINISHED &&
      Boolean(state.winnerId);
    const resolvedMeld = findResolvedMeldPlayer(prevState, state);

    // Skip routine DRAWs, non-resolving PASSes, and pending CLAIM submissions
    // whose window is still open waiting on other claimants.
    if (entry.type === 'DRAW') continue;
    if (entry.type === 'PASS' && !transitionedToWin && !resolvedMeld) continue;
    if (entry.type === 'CLAIM' && !transitionedToWin && !resolvedMeld) continue;

    meaningfulTurn += 1;
    const viewer = state.players.find(p => p.id === viewerPlayerId) ?? state.players[0];
    const shanten = viewerShantenOf(state, viewer.id);
    const shantenDelta = shanten - prevShanten;
    const frameIndex = frames.length;

    // Attribute resolved claim-window outcomes to the actual winner / melder rather
    // than the seat whose final PASS closed the window.
    let frameActorId = entry.playerId;
    let frameActorName = actor?.name ?? entry.playerId;
    let frameSummary = describeEntry(entry, actedTile);
    let frameTile = actedTile;

    if (transitionedToWin && state.winnerId) {
      const winner = state.players.find(p => p.id === state.winnerId);
      frameActorId = state.winnerId;
      frameActorName = winner?.name ?? state.winnerId;
      frameTile = state.winningTile ?? actedTile;
      const winTileName = frameTile?.nameEnglish;
      frameSummary = state.isSelfDrawn
        ? (winTileName ? `won self-drawn with ${winTileName}` : 'declared self-drawn Mahjong')
        : (winTileName ? `claimed ${winTileName} for Mahjong` : 'claimed discard for Mahjong');
    } else if (entry.type === 'PASS' && resolvedMeld) {
      frameActorId = resolvedMeld.playerId;
      frameActorName = resolvedMeld.playerName;
      frameTile = prevState.lastDiscardedTile ?? resolvedMeld.meld.tiles[0];
      const tileName = frameTile?.nameEnglish;
      frameSummary =
        resolvedMeld.meld.type === 'kong'
          ? (tileName ? `declared kong with ${tileName}` : 'declared kong')
          : (tileName ? `claimed ${resolvedMeld.meld.type} with ${tileName}` : `claimed ${resolvedMeld.meld.type}`);
    }

    let turningPoint: ReplayTurningPoint | undefined;
    if (transitionedToWin) {
      turningPoint = {
        frameIndex,
        kind: 'win',
        label: `T${meaningfulTurn} · Mahjong!`,
      };
    } else if (frameActorId === viewer.id && shantenDelta > 0) {
      turningPoint = {
        frameIndex,
        kind: 'shantenDrop',
        label: `T${meaningfulTurn} · Shanten +${shantenDelta}`,
      };
    } else if (!reachedTenpai && shanten === 0) {
      reachedTenpai = true;
      turningPoint = {
        frameIndex,
        kind: 'tenpai',
        label: `T${meaningfulTurn} · Tenpai!`,
      };
    }

    if (turningPoint) {
      turningPoints.push(turningPoint);
    }

    frames.push({
      index: frameIndex,
      turnNumber: meaningfulTurn,
      actorId: frameActorId,
      actorName: frameActorName,
      actionSummary: frameSummary,
      tile: frameTile,
      viewerHand: [...viewer.hand],
      viewerMelds: [...viewer.melds],
      recentDiscards: state.discardPile.slice(-8),
      wallRemaining: state.wall.length,
      viewerShanten: shanten,
      shantenDelta,
      turningPoint,
    });

    prevShanten = shanten;
  }

  return frames.length > 1 ? { frames, turningPoints } : null;
}
