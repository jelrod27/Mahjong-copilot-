'use client';

/* Learning-aid effects intentionally key on narrow hand/meld/flower signatures
 * so opponent turns do not recompute identical projections or 34-tile scans. */
/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect, useCallback } from 'react';
import { GameState, GamePhase } from '@/models/GameState';
import { Tile, TileFactory } from '@/models/Tile';
import { canPlayerWin } from '@/engine/winDetection';
import { AvailableClaim, TutorAdvice } from '@/engine/types';
import { getTutorAdvice } from '@/engine/tutor';
import { computeHeatOverlays, type TileHeatOverlay } from '@/engine/shantenHeat';
import type { DisplayMode } from '@/store/actions/settingsActions';
import { projectFaan, type FaanProjection } from '@/engine/faanProjection';
import type { TenpaiStatus } from './useGameController';

interface UseLearningAidsOptions {
  game: GameState | null;
  humanIndex: number;
  canDeclareWin: boolean;
  claimOptions: AvailableClaim[];
  showTutor: boolean;
  displayMode: DisplayMode;
  liveFaanMeter: boolean;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface LearningAidsState {
  suggestedTileId: string | undefined;
  tutorAdvice: TutorAdvice | null;
  tenpaiStatus: TenpaiStatus | null;
  tileClassifications: Map<string, 'green' | 'orange' | 'red'>;
  heatOverlays: Map<string, TileHeatOverlay>;
  faanProjection: FaanProjection | null;
  clearAdvice: () => void;
  resetLearningAids: () => void;
}

/**
 * Derives and manages the optional in-game learning overlays:
 * tutor discard/claim tips, shanten heatmap, live faan projection, and
 * easy-mode persistent tenpai wait badge.
 */
export function useLearningAids({
  game,
  humanIndex,
  canDeclareWin,
  claimOptions,
  showTutor,
  displayMode,
  liveFaanMeter,
  difficulty,
}: UseLearningAidsOptions): LearningAidsState {
  const [suggestedTileId, setSuggestedTileId] = useState<string | undefined>();
  const [tutorAdvice, setTutorAdvice] = useState<TutorAdvice | null>(null);
  const [tenpaiStatus, setTenpaiStatus] = useState<TenpaiStatus | null>(null);
  const [tileClassifications, setTileClassifications] = useState<
    Map<string, 'green' | 'orange' | 'red'>
  >(new Map());
  const [heatOverlays, setHeatOverlays] = useState<Map<string, TileHeatOverlay>>(new Map());
  const [faanProjection, setFaanProjection] = useState<FaanProjection | null>(null);

  const clearAdvice = useCallback(() => {
    setTutorAdvice(null);
    setSuggestedTileId(undefined);
  }, []);

  const resetLearningAids = useCallback(() => {
    setSuggestedTileId(undefined);
    setTutorAdvice(null);
    setTenpaiStatus(null);
    setTileClassifications(new Map());
    setHeatOverlays(new Map());
    setFaanProjection(null);
  }, []);

  // === Display overlay hook (tutor / shantenHeat / off) ===
  useEffect(() => {
    if (!game || game.phase !== GamePhase.PLAYING) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTutorAdvice(null);
      setSuggestedTileId(undefined);
      setTileClassifications(new Map());
      setHeatOverlays(new Map());
      return;
    }

    const isHumanDiscardTurn = game.turnPhase === 'discard' && game.currentPlayerIndex === humanIndex;
    const isClaimPhase = game.turnPhase === 'claim' && claimOptions.length > 0;

    if (displayMode === 'shantenHeat') {
      setTutorAdvice(null);
      setSuggestedTileId(undefined);
      setTileClassifications(new Map());

      if (isHumanDiscardTurn) {
        const player = game.players[humanIndex];
        setHeatOverlays(computeHeatOverlays(player.hand, player.melds));
      } else {
        setHeatOverlays(new Map());
      }
      return;
    }

    setHeatOverlays(new Map());

    if (displayMode !== 'tutor' || !showTutor) {
      setTutorAdvice(null);
      setSuggestedTileId(undefined);
      setTileClassifications(new Map());
      return;
    }

    if (isHumanDiscardTurn || isClaimPhase) {
      const advice = getTutorAdvice(game, humanIndex, claimOptions, canDeclareWin);
      setTutorAdvice(advice);
      setSuggestedTileId(advice?.suggestedTileId);
      if (advice?.tileClassifications) {
        const map = new Map<string, 'green' | 'orange' | 'red'>();
        for (const tc of advice.tileClassifications) {
          if (tc.color !== 'neutral') map.set(tc.tileId, tc.color);
        }
        setTileClassifications(map);
      } else {
        setTileClassifications(new Map());
      }
    } else {
      setTutorAdvice(null);
      setSuggestedTileId(undefined);
      setTileClassifications(new Map());
    }
  }, [
    game?.turnPhase, game?.currentPlayerIndex, game?.phase, game?.players[humanIndex]?.hand,
    claimOptions, showTutor, displayMode, humanIndex, canDeclareWin,
  ]);

  // === Live faan projection ===
  const humanPlayerForFaan = game?.players[humanIndex];
  const faanHandSig = humanPlayerForFaan?.hand.map(t => t.id).join(',') ?? '';
  const faanMeldSig = humanPlayerForFaan?.melds
    .map(m => `${m.type}:${m.tiles.map(t => t.id).join('.')}`)
    .join('|') ?? '';
  const faanFlowerSig = humanPlayerForFaan?.flowers.map(t => t.id).join(',') ?? '';

  useEffect(() => {
    if (!liveFaanMeter || !game || game.phase !== GamePhase.PLAYING) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFaanProjection(null);
      return;
    }
    const humanPlayer = game.players[humanIndex];
    if (!humanPlayer) {
      setFaanProjection(null);
      return;
    }
    try {
      const projection = projectFaan(
        humanPlayer.hand,
        humanPlayer.melds,
        humanPlayer.seatWind,
        game.prevailingWind,
        humanPlayer.flowers,
      );
      setFaanProjection(projection);
    } catch (err) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[faanProjection] compute failed', err);
      }
      setFaanProjection(null);
    }
  }, [faanHandSig, faanMeldSig, faanFlowerSig, game?.phase, game?.prevailingWind, humanIndex, liveFaanMeter]);

  // === Persistent tenpai badge (easy mode, all phases) ===
  useEffect(() => {
    if (difficulty !== 'easy' || !game || game.phase !== GamePhase.PLAYING) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTenpaiStatus(null);
      return;
    }

    const humanPlayer = game.players[humanIndex];
    if (!humanPlayer) {
      setTenpaiStatus(null);
      return;
    }

    const hand = humanPlayer.hand;
    const melds = humanPlayer.melds;
    const waits: string[] = [];

    if (canPlayerWin(hand, melds)) {
      setTenpaiStatus({ isTenpai: true, waits: ['Already winning!'] });
      return;
    }

    const tested = new Set<string>();
    const allTiles: Tile[] = TileFactory.getAllTiles();

    for (const tile of allTiles) {
      const key = `${tile.suit}_${tile.number ?? tile.wind ?? tile.dragon}`;
      if (tested.has(key)) continue;
      tested.add(key);

      if (canPlayerWin([...hand, tile], melds)) {
        waits.push(tile.nameEnglish);
      }
    }

    setTenpaiStatus(waits.length > 0 ? { isTenpai: true, waits } : null);
  }, [faanHandSig, faanMeldSig, game?.phase, difficulty, humanIndex]);

  return {
    suggestedTileId,
    tutorAdvice,
    tenpaiStatus,
    tileClassifications,
    heatOverlays,
    faanProjection,
    clearAdvice,
    resetLearningAids,
  };
}
