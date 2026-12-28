'use client';

/* eslint-disable react-hooks/exhaustive-deps */
import { useState, useEffect, useCallback, useRef, type MutableRefObject } from 'react';
import { GameState, GamePhase } from '@/models/GameState';
import type { GameAction } from '@/engine/types';
import soundManager from '@/lib/soundManager';

const TURN_TIMER_TICK_MS = 100;

interface UseHumanTurnTimersOptions {
  game: GameState | null;
  paused: boolean;
  untimed: boolean;
  gameRef: MutableRefObject<GameState | null>;
  humanIndex: number;
  humanId: string;
  selectedTileIdRef: MutableRefObject<string | undefined>;
  humanDiscardInFlightRef: MutableRefObject<boolean>;
  doAction: (playerId: string, action: GameAction, opts?: { bypassDebounce?: boolean }) => GameState | null;
  clearSelectedTile: () => void;
}

/**
 * Owns the human seat's turn-phase timers:
 * - Auto-draw after 300ms when the human's draw phase begins.
 * - Discard timeout auto-discarding the player's selection / drawn tile / last tile.
 * - 100ms visual turn-timer countdown with a 5-second warning chime.
 */
export function useHumanTurnTimers({
  game,
  paused,
  untimed,
  gameRef,
  humanIndex,
  humanId,
  selectedTileIdRef,
  humanDiscardInFlightRef,
  doAction,
  clearSelectedTile,
}: UseHumanTurnTimersOptions): { turnTimer: number; turnTimeout: number } {
  const [turnTimer, setTurnTimer] = useState(0);
  const turnTimerRef = useRef(0);
  const updateTurnTimer = useCallback((value: number) => {
    turnTimerRef.current = value;
    setTurnTimer(value);
  }, []);
  const [turnTimeout, setTurnTimeout] = useState(0);

  // === Auto-draw for human ===
  useEffect(() => {
    if (paused || !game || game.phase !== GamePhase.PLAYING) return;
    if (game.currentPlayerIndex !== humanIndex) return;
    if (game.turnPhase !== 'draw') return;

    const timer = setTimeout(() => {
      doAction(humanId, { type: 'DRAW' }, { bypassDebounce: true });
      soundManager.play('tileDraw');
    }, 300);
    return () => clearTimeout(timer);
  }, [paused, game?.turnPhase, game?.currentPlayerIndex, game?.phase, humanIndex, humanId, doAction]);

  // === Discard timeout — auto-discard if human takes too long ===
  useEffect(() => {
    if (paused || !game || game.phase !== GamePhase.PLAYING) return;
    if (game.turnPhase !== 'discard' || game.currentPlayerIndex !== humanIndex) return;

    humanDiscardInFlightRef.current = false;
    if (untimed) return;

    const timer = setTimeout(() => {
      if (humanDiscardInFlightRef.current) return;
      const current = gameRef.current;
      if (!current || current.turnPhase !== 'discard' || current.currentPlayerIndex !== humanIndex) return;
      const hand = current.players[humanIndex].hand;
      const selectedTileId = selectedTileIdRef.current;
      const selected = selectedTileId
        ? hand.find(t => t.id === selectedTileId)
        : undefined;
      const autoTile =
        selected ??
        (current.lastDrawnTile
          ? hand.find(t => t.id === current.lastDrawnTile?.id)
          : undefined) ??
        hand[hand.length - 1];
      if (autoTile) {
        humanDiscardInFlightRef.current = true;
        const next = doAction(humanId, { type: 'DISCARD', tile: autoTile });
        if (!next) {
          humanDiscardInFlightRef.current = false;
          return;
        }
        soundManager.play('tilePlace');
        clearSelectedTile();
      }
    }, (game.turnTimeLimit ?? 20) * 1000);
    return () => clearTimeout(timer);
  }, [paused, untimed, game?.turnPhase, game?.currentPlayerIndex, game?.phase, humanIndex, humanId, doAction, clearSelectedTile]);

  // === Turn timer arm / disarm ===
  useEffect(() => {
    if (paused || !game || game.phase !== GamePhase.PLAYING) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      updateTurnTimer(0);
      setTurnTimeout(0);
      return;
    }
    if (untimed || game.turnPhase !== 'discard' || game.currentPlayerIndex !== humanIndex) {
      updateTurnTimer(0);
      setTurnTimeout(0);
      return;
    }
    const total = (game.turnTimeLimit ?? 20) * 1000;
    setTurnTimeout(total);
    updateTurnTimer(total);
  }, [paused, untimed, game?.turnPhase, game?.currentPlayerIndex, game?.phase, humanIndex]);

  // === Turn countdown tick ===
  useEffect(() => {
    if (turnTimer <= 0) return;
    if (paused || !game || game.phase !== GamePhase.PLAYING || game.turnPhase !== 'discard' || game.currentPlayerIndex !== humanIndex) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (turnTimer !== 0) updateTurnTimer(0);
      return;
    }
    const interval = setInterval(() => {
      const live = gameRef.current;
      if (!live || live.phase !== GamePhase.PLAYING || live.turnPhase !== 'discard' || live.currentPlayerIndex !== humanIndex) {
        updateTurnTimer(0);
        return;
      }
      const prev = turnTimerRef.current;
      const next = Math.max(0, prev - TURN_TIMER_TICK_MS);
      updateTurnTimer(next);
      if (next <= 5000 && prev > 5000) {
        soundManager.play('turnAlert');
      }
    }, TURN_TIMER_TICK_MS);
    return () => clearInterval(interval);
  }, [paused, turnTimer > 0, game?.phase, game?.turnPhase, game?.currentPlayerIndex, humanIndex]);

  return { turnTimer, turnTimeout };
}
