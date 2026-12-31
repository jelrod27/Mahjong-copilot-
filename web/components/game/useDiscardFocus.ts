'use client';

import { useLayoutEffect, useRef } from 'react';

/** The Discard button unmounts while opponents play. Wait for the rack to be enabled again. */
export function useDiscardFocus(discardTurn: boolean, onDiscard: () => boolean) {
  const rackRef = useRef<HTMLDivElement>(null);
  const returnToRack = useRef(false);

  function discard(fromKeyboard: boolean) {
    const accepted = onDiscard();
    returnToRack.current = accepted && fromKeyboard;
    return accepted;
  }

  useLayoutEffect(() => {
    if (!discardTurn || !returnToRack.current) return;
    returnToRack.current = false;
    if (document.activeElement === document.body) {
      rackRef.current?.querySelector<HTMLButtonElement>('button[tabindex="0"]:enabled')?.focus();
    }
  }, [discardTurn]);

  return { rackRef, discard };
}
