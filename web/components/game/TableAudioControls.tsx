'use client';

import { useEffect, type RefObject } from 'react';
import { Popover } from '@base-ui/react/popover';
import { Music, Volume2, VolumeX, X } from 'lucide-react';
import { AppConstants } from '@/constants/appConstants';
import musicEngine from '@/lib/musicEngine';
import soundManager from '@/lib/soundManager';
import { setMusicEnabled, setMusicVolume, setSoundEnabled, setSoundVolume } from '@/store/actions/settingsActions';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

interface AudioProps {
  header: RefObject<HTMLElement | null>;
}

export default function TableAudioControls({ header, effectsOnly }: AudioProps & { effectsOnly?: boolean }) {
  useEffect(() => {
    const unlock = () => soundManager.resume();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('touchend', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('touchend', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  return (
    <div className="flex shrink-0">
      {!effectsOnly && <VolumeControl header={header} channel="music" />}
      <VolumeControl header={header} channel="sound effects" />
    </div>
  );
}

function VolumeControl({ header, channel }: AudioProps & { channel: 'music' | 'sound effects' }) {
  const dispatch = useAppDispatch();
  const music = channel === 'music';
  const enabled = useAppSelector(s => music ? s.settings.musicEnabled : s.settings.soundEnabled);
  const volume = useAppSelector(s => music ? s.settings.musicVolume : s.settings.soundVolume);
  const setEnabled = music ? setMusicEnabled : setSoundEnabled;
  const setVolume = music ? setMusicVolume : setSoundVolume;
  const defaultVolume = music ? AppConstants.DEFAULT_MUSIC_VOLUME : AppConstants.DEFAULT_SOUND_VOLUME;
  const label = music ? 'Music' : 'Sound effects';
  const level = enabled ? volume : 0;
  const muted = level === 0;
  const Icon = music ? Music : muted ? VolumeX : Volume2;

  function unmute() {
    if (music) {
      // Unlock synchronously on the tap, before the saved preference updates.
      musicEngine.setEnabled(true);
      musicEngine.resume();
    }
    void dispatch(setEnabled(true));
  }

  function toggleMute() {
    if (!muted) {
      void dispatch(setEnabled(false));
      return;
    }
    if (!volume) void dispatch(setVolume(defaultVolume));
    unmute();
    if (!music) {
      soundManager.setVolume((volume || defaultVolume) / 100);
      soundManager.play('tilePlace');
    }
  }

  function changeVolume(next: number) {
    void dispatch(setVolume(next));
    if (next > 0 && !enabled) unmute();
  }

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={label + ' controls' + (muted ? ', muted' : '')}
        title={label + ' controls'}
        className="inline-flex -my-1 size-11 shrink-0 items-center justify-center rounded-lg focus-visible:outline-2 focus-visible:outline-info"
      >
        <span className={`relative grid size-9 place-items-center rounded-lg border ${music
          ? 'border-highlight/30 bg-highlight/10 text-highlight'
          : 'border-info/30 bg-info/10 text-info'}`}>
          <Icon size={19} aria-hidden />
          {music && muted && <span className="absolute top-1/2 left-1 h-0.5 w-6 rotate-45 rounded bg-current" />}
        </span>
      </Popover.Trigger>
      <Popover.Portal>
        {/* Match the header width so opponents stay visible beside it in landscape. */}
        <Popover.Positioner
          anchor={header}
          align="end"
          sideOffset={({ anchor }) => -anchor.height - Math.min(4, header.current?.getBoundingClientRect().top ?? 0)}
          collisionAvoidance={{ align: 'shift', side: 'shift' }}
          collisionPadding={0}
          className="z-60"
        >
          <Popover.Popup
            aria-label={label + ' controls'}
            className={`@container flex w-[min(24rem,var(--anchor-width))] flex-wrap items-center justify-between gap-x-1.5 rounded-xl ring-1 bg-surface px-1 font-sans text-sm text-foreground shadow-lg outline-none ${music ? 'ring-highlight/40' : 'ring-info/40'}`}
          >
            <button
              type="button"
              aria-label={(muted ? 'Unmute ' : 'Mute ') + channel}
              onClick={toggleMute}
              className={`inline-flex h-11 w-11 @min-[18rem]:w-23 shrink-0 items-center justify-center gap-1.5 rounded-lg font-semibold focus-visible:outline-2 ${music
                ? 'bg-highlight/15 text-highlight' : 'bg-info/15 text-info'}`}
            >
              {muted ? <Volume2 size={17} aria-hidden /> : <VolumeX size={17} aria-hidden />}
              <span className="hidden @min-[18rem]:inline">{muted ? 'Unmute' : 'Mute'}</span>
            </button>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={level}
              aria-label={label + ' volume'}
              aria-valuetext={level + '%'}
              onChange={event => changeVolume(event.currentTarget.valueAsNumber)}
              onPointerUp={music ? undefined : event => {
                if (event.currentTarget.valueAsNumber > 0) soundManager.play('tilePlace');
              }}
              className={`h-11 min-w-0 flex-1 @max-[15rem]:order-last @max-[15rem]:basis-full cursor-pointer touch-pan-y focus-visible:outline-2 focus-visible:outline-info ${music ? 'accent-highlight' : 'accent-info'}`}
            />
            <span aria-hidden className="grid w-12 text-center font-semibold leading-tight tabular-nums">
              <span className={music ? 'text-xs text-highlight' : 'text-xs text-info'}>
                {music ? 'Music' : 'Effects'}
              </span>
              {level}%
            </span>
            <Popover.Close aria-label={'Close ' + channel + ' controls'} className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-elevated focus-visible:outline-2">
              <X size={19} aria-hidden />
            </Popover.Close>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
