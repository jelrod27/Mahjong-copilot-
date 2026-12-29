'use client';

import { useState, useEffect } from 'react';

interface GameToastProps {
  message: string | null;
  /** Increments for every game action, even when consecutive messages match. */
  eventId: number;
  /** Compact tables pin the latest discard beside the turn indicator. */
  shownInBanner?: boolean;
}

/** Remain mounted outside the turn banner, even when Coach covers the board. */
export function GameActionAnnouncement({ message, eventId }: Pick<GameToastProps, 'message' | 'eventId'>) {
  return (
    <div
      className="sr-only"
      data-testid="game-action-announcement"
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      {message && <span key={eventId}>{message}</span>}
    </div>
  );
}

export default function GameToast({ message, eventId, shownInBanner }: GameToastProps) {
  const [dismissedEventId, setDismissedEventId] = useState<number | null>(null);
  const dismissed = dismissedEventId === eventId;

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setDismissedEventId(eventId), 2000);
    return () => clearTimeout(timer);
  }, [eventId, message]);

  if (!message || dismissed) return null;
  return (
    <div
      key={eventId}
      className={`absolute inset-x-0 top-1/2 -translate-y-1/2 roomy:fixed roomy:top-4 roomy:left-1/2 roomy:right-auto roomy:-translate-x-1/2 roomy:translate-y-0 z-30 pointer-events-none ${shownInBanner ? 'hidden roomy:block' : ''}`}
      aria-hidden="true"
    >
      <div className="max-w-md rounded-xl border border-white/15 bg-background px-1 py-1 leading-tight roomy:px-4 roomy:py-2.5 shadow-ds-md backdrop-blur-md animate-fade-in">
        <span className="font-sans text-xs text-foreground roomy:text-sm">
          {message}
        </span>
      </div>
    </div>
  );
}
