'use client';

import type { RefObject } from 'react';
import { Popover } from '@base-ui/react/popover';
import { Music, Volume2, VolumeX, X } from 'lucide-react';
import { AppConstants } from '@/constants/appConstants';
import musicEngine from '@/lib/musicEngine';
import { setMusicEnabled, setMusicVolume } from '@/store/actions/settingsActions';
import { useAppDispatch, useAppSelector } from '@/store/hooks';

export default function MusicControls({ header }: { header: RefObject<HTMLElement | null> }) {
  const dispatch = useAppDispatch();
  const enabled = useAppSelector(s => s.settings.musicEnabled);
  const volume = useAppSelector(s => s.settings.musicVolume);
  const level = enabled ? volume : 0;
  const muted = level === 0;

  function unmute() {
    // Unlock synchronously on the tap, before the saved preference updates.
    musicEngine.setEnabled(true);
    musicEngine.resume();
    void dispatch(setMusicEnabled(true));
  }

  function toggleMute() {
    if (!muted) {
      void dispatch(setMusicEnabled(false));
      return;
    }
    if (!volume) void dispatch(setMusicVolume(AppConstants.DEFAULT_MUSIC_VOLUME));
    unmute();
  }

  function changeVolume(next: number) {
    void dispatch(setMusicVolume(next));
    if (next > 0 && !enabled) unmute();
  }

  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={muted ? 'Music controls, muted' : 'Music controls'}
        title="Music controls"
        className="inline-flex -my-1 size-11 shrink-0 items-center justify-center rounded-lg text-highlight focus-visible:outline-2 focus-visible:outline-info"
      >
        <span className="relative grid size-9 place-items-center rounded-lg border border-highlight/30 bg-highlight/10">
          <Music size={19} aria-hidden />
          {muted && <span className="absolute top-1/2 left-1 h-0.5 w-6 rotate-45 rounded bg-current" />}
        </span>
      </Popover.Trigger>
      <Popover.Portal>
        {/* Match the header width so opponents stay visible beside it in landscape. */}
        <Popover.Positioner
          anchor={header}
          align="end"
          sideOffset={({ anchor }) => -anchor.height - 4}
          collisionAvoidance={{ align: 'shift', side: 'shift' }}
          collisionPadding={0}
          className="z-60"
        >
          <Popover.Popup
            aria-label="Music controls"
            className="@container flex w-[min(24rem,var(--anchor-width))] flex-wrap items-center justify-between gap-x-1.5 rounded-xl ring-1 ring-highlight/40 bg-surface px-1 font-sans text-sm text-foreground shadow-lg outline-none"
          >
            <button
              type="button"
              aria-label={muted ? 'Unmute music' : 'Mute music'}
              onClick={toggleMute}
              className="inline-flex h-11 w-11 @min-[18rem]:w-23 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-highlight/15 font-semibold text-highlight focus-visible:outline-2"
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
              aria-label="Music volume"
              aria-valuetext={level + '%'}
              onChange={event => changeVolume(event.currentTarget.valueAsNumber)}
              className="h-11 min-w-0 flex-1 @max-[15rem]:order-last @max-[15rem]:basis-full cursor-pointer accent-highlight focus-visible:outline-2 focus-visible:outline-info"
            />
            <span aria-hidden className="w-10 text-right font-medium tabular-nums">{level}%</span>
            <Popover.Close aria-label="Close music controls" className="grid size-11 shrink-0 place-items-center rounded-lg text-muted-foreground hover:bg-elevated focus-visible:outline-2">
              <X size={19} aria-hidden />
            </Popover.Close>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
