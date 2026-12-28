'use client';

/* eslint-disable react-hooks/exhaustive-deps */
import { useEffect, useRef, useCallback } from 'react';
import type { GameState } from '@/models/GameState';
import { speakTile, type TileVoiceLanguage } from '@/lib/tileVoice';

/**
 * Announces discarded tiles in the user's selected tile-voice language,
 * deduplicating by tile id within a hand and exposing a reset callback for hand boundaries.
 */
export function useTileVoiceCallouts(
  game: GameState | null,
  tileVoice: 'off' | TileVoiceLanguage,
  humanId: string,
): { resetVoiceCallouts: () => void } {
  const lastSpokenDiscardIdRef = useRef<string | undefined>(undefined);

  const resetVoiceCallouts = useCallback(() => {
    // Tile ids repeat across hands (`dot_7_3`), so clear at every hand boundary.
    lastSpokenDiscardIdRef.current = undefined;
  }, []);

  useEffect(() => {
    if (tileVoice === 'off' || !game) return;
    const tile = game.lastDiscardedTile;
    const discarderId = game.lastDiscardedBy;
    if (!tile || !discarderId) return;
    if (lastSpokenDiscardIdRef.current === tile.id) return;
    lastSpokenDiscardIdRef.current = tile.id;
    const discarder = game.players.find(p => p.id === discarderId);
    const speakerLabel = discarder
      ? (discarder.id === humanId ? 'You discarded' : `${discarder.name} discarded`)
      : undefined;
    speakTile(tile, tileVoice, speakerLabel);
  }, [game?.lastDiscardedTile?.id, game?.lastDiscardedBy, tileVoice, humanId]);

  return { resetVoiceCallouts };
}
