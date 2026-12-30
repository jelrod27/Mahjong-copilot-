'use client';

import { useEffect } from 'react';
import soundManager from '@/lib/soundManager';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { initializeSettings } from '@/store/actions/settingsActions';

export function SettingsInitializer() {
  const dispatch = useAppDispatch();
  const effectsLevel = useAppSelector(s => s.settings.soundEnabled ? s.settings.soundVolume : 0);

  useEffect(() => {
    soundManager.setVolume(effectsLevel / 100);
  }, [effectsLevel]);

  useEffect(() => {
    void dispatch(initializeSettings());
  }, [dispatch]);

  return null;
}
