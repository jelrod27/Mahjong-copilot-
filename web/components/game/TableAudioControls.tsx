'use client';

import { useEffect, type RefObject } from 'react';
import { Popover } from '@base-ui/react/popover';
import { Music, Speech, Volume2, VolumeX, X } from 'lucide-react';
import { AppConstants } from '@/constants/appConstants';
import musicEngine from '@/lib/musicEngine';
import soundManager from '@/lib/soundManager';
import { previewTileVoice } from '@/lib/tileVoice';
import {
  setMusicEnabled, setMusicVolume, setSoundEnabled, setSoundVolume,
  setTileVoiceEnabled, setTileVoiceVolume,
} from '@/store/actions/settingsActions';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

interface AudioProps {
  header: RefObject<HTMLElement | null>;
}

export default function TableAudioControls({ header, hideMusic }: AudioProps & { hideMusic?: boolean }) {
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
      {!hideMusic && <VolumeControl header={header} channel="music" />}
      <VolumeControl header={header} channel="effects" />
      <VolumeControl header={header} channel="voice" />
    </div>
  );
}

const channels = {
  music: {
    label: 'Music', name: 'music', icon: Music, color: 'text-highlight',
    enabledKey: 'musicEnabled', volumeKey: 'musicVolume', defaultVolume: AppConstants.DEFAULT_MUSIC_VOLUME,
    setEnabled: setMusicEnabled, setVolume: setMusicVolume,
  },
  effects: {
    label: 'Sound effects', name: 'sound effects', icon: Volume2, color: 'text-info',
    enabledKey: 'soundEnabled', volumeKey: 'soundVolume', defaultVolume: AppConstants.DEFAULT_SOUND_VOLUME,
    setEnabled: setSoundEnabled, setVolume: setSoundVolume,
  },
  voice: {
    label: 'Tile voice', name: 'tile voices', icon: Speech, color: 'text-success',
    enabledKey: 'tileVoiceEnabled', volumeKey: 'tileVoiceVolume', defaultVolume: AppConstants.DEFAULT_TILE_VOICE_VOLUME,
    setEnabled: setTileVoiceEnabled, setVolume: setTileVoiceVolume,
  },
} as const;

function VolumeControl({ header, channel }: AudioProps & { channel: keyof typeof channels }) {
  const dispatch = useAppDispatch();
  const { label, name, icon, color, enabledKey, volumeKey, setEnabled, setVolume, defaultVolume } = channels[channel];
  const enabled = useAppSelector(s => s.settings[enabledKey]);
  const volume = useAppSelector(s => s.settings[volumeKey]);
  const language = useAppSelector(s => s.settings.tileVoice);
  const level = enabled ? volume : 0;
  const muted = level === 0;
  const Icon = channel === 'effects' && muted ? VolumeX : icon;

  function unmute() {
    if (channel === 'music') {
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
    if (channel === 'voice') {
      previewTileVoice(language, volume || defaultVolume);
    } else if (channel === 'effects') {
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
        <span className={`relative grid size-9 place-items-center rounded-lg border border-current/30 bg-current/10 ${color}`}>
          <Icon size={19} aria-hidden />
          {channel !== 'effects' && muted && <span className="absolute top-1/2 left-1 h-0.5 w-6 rotate-45 rounded bg-current" />}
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
            className={`@container flex w-[min(24rem,var(--anchor-width))] flex-wrap items-center justify-between gap-x-1.5 rounded-xl ring-1 ring-current/40 bg-surface px-1 font-sans text-sm shadow-lg outline-none ${color}`}
          >
            <button
              type="button"
              aria-label={(muted ? 'Unmute ' : 'Mute ') + name}
              onClick={toggleMute}
              className="inline-flex h-11 w-11 @min-[18rem]:w-23 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-current/15 font-semibold focus-visible:outline-2"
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
              onPointerUp={event => {
                const next = event.currentTarget.valueAsNumber;
                if (!next) return;
                if (channel === 'effects') soundManager.play('tilePlace');
                if (channel === 'voice') previewTileVoice(language, next);
              }}
              className="h-11 min-w-0 flex-1 @max-[15rem]:order-last @max-[15rem]:basis-full cursor-pointer touch-pan-y focus-visible:outline-2 focus-visible:outline-info accent-current"
            />
            <span aria-hidden className="grid w-12 text-center font-semibold leading-tight tabular-nums">
              <span className="text-xs capitalize">{channel}</span>
              <span className="text-foreground">{level}%</span>
            </span>
            <Popover.Close aria-label={'Close ' + label.toLowerCase() + ' controls'} className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-elevated focus-visible:outline-2">
              <X size={19} aria-hidden />
            </Popover.Close>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
