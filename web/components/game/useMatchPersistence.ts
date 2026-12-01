'use client';

import { useEffect, useRef } from 'react';
import type { GameState } from '@/models/GameState';
import type { MatchState } from '@/models/MatchState';
import { saveGame, clearSavedGame, type MatchSaveSlot } from '@/lib/matchStorage';

/** Coalesce rapid mid-hand AI/turn updates into at most one localStorage write per window. */
export const MATCH_SAVE_DEBOUNCE_MS = 600;

/**
 * Persist an in-progress match to localStorage without blocking the main thread
 * on every single AI draw/discard/pass transition.
 *
 * Guarantees:
 * - Immediate write on first deal for a match/hand and on phase changes (e.g. `betweenHands`).
 * - Immediate clear when `match.phase === 'finished'`.
 * - Coalesced trailing write during rapid mid-hand turns.
 * - Synchronous flush on `pagehide`, `visibilitychange` (hidden), and unmount so reloads never lose progress.
 */
export function useMatchPersistence(
  match: MatchState | null,
  game: GameState | null,
  saveSlot: MatchSaveSlot,
): void {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<{
    match: MatchState;
    game: GameState | null;
    slot: MatchSaveSlot;
  } | null>(null);
  const lastImmediateKeyRef = useRef<string | null>(null);

  const flushPending = () => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    const pending = pendingRef.current;
    if (pending) {
      pendingRef.current = null;
      saveGame(pending.match, pending.game, pending.slot);
    }
  };

  useEffect(() => {
    if (!match) return;

    if (match.phase === 'finished') {
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      pendingRef.current = null;
      lastImmediateKeyRef.current = null;
      clearSavedGame(saveSlot);
      return;
    }

    // Immediate write on match/hand boundary or phase change so a reload right after deal or hand-end never loses state.
    const boundaryKey = `${saveSlot}:${match.handNumber}:${match.phase}:${game?.id ?? ''}`;
    if (lastImmediateKeyRef.current !== boundaryKey || match.phase === 'betweenHands') {
      lastImmediateKeyRef.current = boundaryKey;
      if (timerRef.current !== null) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      pendingRef.current = null;
      saveGame(match, game, saveSlot);
      return;
    }

    pendingRef.current = { match, game, slot: saveSlot };
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      const pending = pendingRef.current;
      if (pending) {
        pendingRef.current = null;
        saveGame(pending.match, pending.game, pending.slot);
      }
    }, MATCH_SAVE_DEBOUNCE_MS);
  }, [match, game, saveSlot]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPageHide = () => flushPending();
    const onVisibilityChange = () => {
      if (document.visibilityState === 'hidden') flushPending();
    };
    window.addEventListener('pagehide', onPageHide);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', onPageHide);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      flushPending();
    };
  }, []);
}
