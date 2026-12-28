'use client';

import { useCallback, useEffect, useRef } from 'react';
import type { GameState } from '@/models/GameState';
import type { MatchState } from '@/models/MatchState';
import { dailySeed } from '@/lib/dailyHand';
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
  saveSlot: MatchSaveSlot | null,
): void {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRef = useRef<{
    match: MatchState;
    game: GameState | null;
    slot: MatchSaveSlot;
  } | null>(null);
  const lastImmediateKeyRef = useRef<string | null>(null);

  const cancelPending = useCallback(() => {
    if (timerRef.current !== null) clearTimeout(timerRef.current);
    timerRef.current = null;
    pendingRef.current = null;
  }, []);

  const flushPending = useCallback(() => {
    const pending = pendingRef.current;
    cancelPending();
    // UTC midnight can pass between scheduling the write and flushing it.
    if (!pending || (pending.slot === 'daily' && pending.game?.seed !== dailySeed())) return;
    saveGame(pending.match, pending.game, pending.slot);
  }, [cancelPending]);

  useEffect(() => {
    cancelPending();
    if (!match || !saveSlot || (saveSlot === 'daily' && game?.seed !== dailySeed())) {
      lastImmediateKeyRef.current = null;
      return;
    }
    if (match.phase === 'finished') {
      lastImmediateKeyRef.current = null;
      clearSavedGame(saveSlot);
      return;
    }

    const boundaryKey = `${saveSlot}:${match.handNumber}:${match.phase}:${game?.id ?? ''}`;
    if (lastImmediateKeyRef.current !== boundaryKey || match.phase === 'betweenHands') {
      lastImmediateKeyRef.current = boundaryKey;
      saveGame(match, game, saveSlot);
      return;
    }
    pendingRef.current = { match, game, slot: saveSlot };
    timerRef.current = setTimeout(flushPending, MATCH_SAVE_DEBOUNCE_MS);
  }, [match, game, saveSlot, cancelPending, flushPending]);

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
  }, [flushPending]);
}
