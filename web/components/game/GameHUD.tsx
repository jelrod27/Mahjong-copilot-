'use client';

import { useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Lightbulb, LogOut, Volume2, VolumeX } from 'lucide-react';
import { WindTile } from '@/models/Tile';
import { TurnPhase } from '@/models/GameState';
import soundManager from '@/lib/soundManager';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setShowTutor } from '@/store/actions/settingsActions';
import MusicControls from './MusicControls';
import GlossaryTerm from './GlossaryTerm';

export interface PracticeControls {
  showHints: boolean;
  onToggle: () => void;
}

interface GameHUDProps {
  practice?: PracticeControls;
  wallCount: number;
  prevailingWind: WindTile;
  turnPhase: TurnPhase;
  handNumber?: number;
  matchMode?: 'quick' | 'full' | 'single';
}

const WIND_CHARS: Record<WindTile, string> = {
  [WindTile.EAST]: '東',
  [WindTile.SOUTH]: '南',
  [WindTile.WEST]: '西',
  [WindTile.NORTH]: '北',
};

const ROUND_INDEX: Record<WindTile, number> = {
  [WindTile.EAST]: 1,
  [WindTile.SOUTH]: 2,
  [WindTile.WEST]: 3,
  [WindTile.NORTH]: 4,
};

const PHASE_LABELS: Record<TurnPhase, string> = {
  draw: 'Drawing',
  discard: 'Discard',
  claim: 'Claims',
  endOfTurn: 'End of turn',
};

function IconToggle({
  pressed,
  onClick,
  label,
  children,
}: {
  pressed: boolean;
  onClick: () => void;
  label: string;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={pressed}
      aria-label={label}
      className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-fast ease-ds-out focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-info/50 ${
        pressed
          ? 'border-info/50 bg-info/15 text-info'
          : 'border-border/40 bg-background/30 text-muted-foreground hover:border-info/35 hover:text-info'
      }`}
    >
      {children}
    </button>
  );
}

export default function GameHUD({
  wallCount,
  prevailingWind,
  turnPhase,
  handNumber,
  matchMode,
  practice,
}: GameHUDProps) {
  const header = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [soundOn, setSoundOn] = useState(soundManager.isEnabled());
  const tutorSetting = useAppSelector((s) => s.settings.showTutor);
  const showTutor = practice?.showHints ?? tutorSetting;
  const dispatch = useAppDispatch();

  const totalRounds = matchMode === 'full' ? 4 : matchMode ? 1 : null;
  const roundIndex = ROUND_INDEX[prevailingWind] ?? 1;

  const leaveToMenu = () => {
    if (practice) {
      if (window.confirm('Leave this untimed hand and return to practice? This hand is not saved.')) {
        router.replace('/practice');
      }
      return;
    }
    if (
      window.confirm(
        'Leave this game and return to the play menu? Your progress in this hand will be lost.',
      )
    ) {
      router.push('/play');
    }
  };

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    soundManager.setEnabled(next);
    if (next) soundManager.play('tilePlace');
  };

  const toggleAssist = () => {
    dispatch(setShowTutor(!showTutor));
  };

  return (
    <div ref={header} className="flex w-full items-center justify-between gap-2 font-sans text-xs">
      <div className="flex min-w-0 flex-wrap items-center gap-x-1 roomy:gap-x-2">
        <span data-testid="round-progress-badge" className="shrink-0 rounded-md border border-highlight/30 bg-highlight/10 px-1.5 py-0.5 font-display text-[10px] font-semibold tracking-wide text-highlight">
          {WIND_CHARS[prevailingWind]}
          {totalRounds != null && (
            <span className="ml-0.5">· R{roundIndex}/{totalRounds}</span>
          )}
          {handNumber != null && (
            <span className="ml-0.5 font-normal text-muted-foreground">· H{handNumber}</span>
          )}
        </span>
        <GlossaryTerm term="Wall">
          <span
            data-testid="wall-count-display"
            className={`inline-block whitespace-nowrap text-info ${wallCount <= 8 ? 'late-wall-heartbeat' : ''}`}
          >
            Wall {wallCount}
          </span>
        </GlossaryTerm>
        {practice ? (
          <span className="text-xs text-highlight">Untimed</span>
        ) : (
          <span className="hidden truncate text-[10px] text-muted-foreground sm:inline">
            {PHASE_LABELS[turnPhase]}
          </span>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-1">
        <IconToggle
          pressed={showTutor}
          onClick={practice?.onToggle ?? toggleAssist}
          label={showTutor ? 'Hide Beginner Assist hints' : 'Show Beginner Assist hints'}
        >
          <Lightbulb className="size-3.5" strokeWidth={2} aria-hidden />
        </IconToggle>
        {!practice && <MusicControls header={header} />}
        <button
          type="button"
          onClick={toggleSound}
          aria-label={soundOn ? 'Mute game sounds' : 'Unmute game sounds'}
          className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border transition-colors duration-fast focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-info/50 ${
            soundOn
              ? 'border-border/40 bg-background/30 text-muted-foreground hover:border-info/35 hover:text-info'
              : 'border-info/40 bg-info/10 text-info'
          }`}
        >
          {soundOn ? (
            <Volume2 className="size-3.5" strokeWidth={2} aria-hidden />
          ) : (
            <VolumeX className="size-3.5" strokeWidth={2} aria-hidden />
          )}
        </button>
        <button
          type="button"
          onClick={leaveToMenu}
          aria-label={practice ? 'Leave hand and return to practice' : 'Leave game and return to play menu'}
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border/40 bg-background/30 text-muted-foreground transition-colors hover:border-info/35 hover:text-info focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-info/50"
        >
          <LogOut className="size-3.5" strokeWidth={2} aria-hidden />
        </button>
      </div>
    </div>
  );
}
