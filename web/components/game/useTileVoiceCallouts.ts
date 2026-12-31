'use client';

import { useEffect, useRef } from 'react';
import { PlayerAction, type GameState } from '@/models/GameState';
import { cancelTileVoice, speakTile, type TileVoiceLanguage } from '@/lib/tileVoice';
import { useAppSelector } from '@/store/hooks';

export type TileVoicePreference = 'off' | { language: TileVoiceLanguage; volume: number };

export function useTileVoicePreference(): TileVoicePreference {
  const language = useAppSelector(s => s.settings.tileVoice);
  const enabled = useAppSelector(s => s.settings.tileVoiceEnabled);
  const volume = useAppSelector(s => s.settings.tileVoiceVolume);
  return enabled && volume > 0 ? { language, volume } : 'off';
}

export function useTileVoiceCallouts(
  game: GameState | null,
  voice: TileVoicePreference,
  humanId: string,
) {
  const previous = useRef<GameState | null>(null);
  const enabled = voice !== 'off';
  useEffect(() => {
    if (enabled) return cancelTileVoice;
  }, [enabled]);

  useEffect(() => {
    const before = previous.current;
    // The first snapshot may be a resumed game. Track even muted discards
    // so changing volume or polling the same room never repeats one.
    previous.current = game;
    if (voice === 'off' || !game || before?.id !== game.id || document.hidden ||
        game.turnHistory.length <= before.turnHistory.length) return;

    const turn = game.turnHistory.at(-1);
    if (turn?.action !== PlayerAction.DISCARD || !turn.tile) return;
    const discarder = game.players.find(p => p.id === turn.playerId);
    const speaker = discarder?.id === humanId ? 'You' : discarder?.name;
    speakTile(turn.tile, voice.language, voice.volume, speaker && `${speaker} discarded`);
  }, [game, voice, humanId]);
}
