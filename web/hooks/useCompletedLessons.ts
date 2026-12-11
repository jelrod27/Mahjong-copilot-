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
    return null;
  }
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
  const completedLessons = useMemo(() => parseLessons(stored), [stored]);

  const markComplete = useCallback((lessonId: string) => {
    const current = parseLessons(snapshot());
    if (current.includes(lessonId)) return;
    localStorage.setItem(
      COMPLETED_LESSONS_KEY,
      JSON.stringify([...current, lessonId]),
    );
    window.dispatchEvent(new Event(LESSONS_CHANGED));
  }, []);

  return { completedLessons, markComplete };
}
