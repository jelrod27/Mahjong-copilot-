'use client';

import { useEffect } from 'react';
import musicEngine from '@/lib/musicEngine';
import { GamePhase } from '@/models/GameState';
import { useAppSelector } from '@/store/hooks';

export function useParlourMusic(phase: GamePhase | undefined) {
  const enabled = useAppSelector(s => s.settings.musicEnabled);
  const volume = useAppSelector(s => s.settings.musicVolume);

  // Setting the volume cancels gain ramps, including the solo result fade.
  useEffect(() => {
    musicEngine.setEnabled(enabled);
    musicEngine.setVolume(volume / 100);
  }, [enabled, volume]);

  useEffect(() => {
    // Solo keeps the score under its result screen. Online returns to the
    // room between hands, where there is no active table.
    if (phase === undefined) musicEngine.stop();
    else if (enabled && phase === GamePhase.PLAYING) musicEngine.play('parlour');
  }, [enabled, phase]);

  useEffect(() => {
    // A gesture can arrive before the deal, or after playback was queued.
    // Touch browsers may only grant activation on release.
    const unlock = () => musicEngine.resume();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('touchend', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('keydown', unlock);
      musicEngine.stop();
    };
  }, []);
}
