'use client';

import { useCallback, useMemo, useSyncExternalStore } from 'react';

const COMPLETED_LESSONS_KEY = '@mahjong_completed_lessons';
const LESSONS_CHANGED = 'mahjong:lessons-changed';
const NONE: string[] = [];

function subscribe(refresh: () => void) {
  function onStorage(event: StorageEvent) {
    if (event.key === COMPLETED_LESSONS_KEY || event.key === null) refresh();
  }
  window.addEventListener('storage', onStorage);
  // Browsers only send storage events to other documents.
  window.addEventListener(LESSONS_CHANGED, refresh);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(LESSONS_CHANGED, refresh);
  };
}

function snapshot() {
  try {
    return localStorage.getItem(COMPLETED_LESSONS_KEY);
  } catch {
    return undefined;
  }
}

function refreshProgress() {
  window.dispatchEvent(new Event(LESSONS_CHANGED));
}

function parseLessons(raw: string | null): string[] {
  if (!raw) return NONE;
  try {
    const ids: unknown = JSON.parse(raw);
    return Array.isArray(ids) && ids.every(id => typeof id === 'string') ? ids : NONE;
  } catch {
    return NONE;
  }
}

export default function useCompletedLessons() {
  const stored = useSyncExternalStore(subscribe, snapshot, () => null);
  const completedLessons = useMemo(() => parseLessons(stored ?? null), [stored]);

  const markComplete = useCallback((lessonId: string, isNext: (ids: string[]) => boolean) => {
    try {
      // A failed read must never turn into a write over existing credit.
      const current = parseLessons(localStorage.getItem(COMPLETED_LESSONS_KEY));
      if (!current.includes(lessonId)) {
        if (!isNext(current)) {
          refreshProgress();
          return 'ineligible';
        }
        localStorage.setItem(
          COMPLETED_LESSONS_KEY,
          JSON.stringify([...current, lessonId]),
        );
      }
    } catch {
      return 'unsaved';
    }
    refreshProgress();
    return 'saved';
  }, []);

  return { completedLessons, markComplete, progressUnavailable: stored === undefined, refreshProgress };
}
