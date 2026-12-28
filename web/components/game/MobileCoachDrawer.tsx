'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronUp, GraduationCap } from 'lucide-react';
import { GameState } from '@/models/GameState';
import { FaanProjection } from '@/engine/faanProjection';
import ExposedMelds from './ExposedMelds';
import FaanMeter from './FaanMeter';
import DiscardReadingPanel from './DiscardReadingPanel';

interface MobileCoachDrawerProps {
  game: GameState;
  children?: ReactNode;
  suggestion?: string;
  lastDiscard?: string;
  humanPlayerId: string;
  faanProjection: FaanProjection | null;
}

/** Collapsible coach tools on narrow viewports — keeps the table area taller. */
export default function MobileCoachDrawer({
  game, children, suggestion, lastDiscard,
  humanPlayerId,
  faanProjection,
}: MobileCoachDrawerProps) {
  const [open, setOpen] = useState(false);
  const opponents = game.players.filter(player => player.id !== humanPlayerId && player.melds.length > 0);
  const panelId = useId();
  const trigger = useRef<HTMLButtonElement>(null);

  return (
    <div
      className="game-mobile-coach flex min-h-0 flex-col px-2 pb-1 roomy:hidden"
      data-testid="mobile-coach-drawer"
      onKeyDown={event => {
        if (open && event.key === 'Escape') {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        onClick={() => setOpen(v => !v)}
        aria-expanded={open}
        aria-controls={panelId}
        className="game-hud-surface flex min-h-10 w-full shrink-0 items-center justify-between gap-2 px-3 py-2 font-sans text-xs text-foreground"
      >
        <span className="flex items-center gap-2 font-medium">
          <GraduationCap size={14} className="text-accent" aria-hidden />
          Coach tools{opponents.length > 0 && ' & melds'}
          {open && lastDiscard && <span className="text-muted-foreground">· {lastDiscard}</span>}
          {!open && (
            <span className="text-muted-foreground">
              {suggestion ? `· Try ${suggestion}` : '· Faan & discard reading'}
            </span>
          )}
        </span>
        {open ? <ChevronUp size={16} aria-hidden /> : <ChevronDown size={16} aria-hidden />}
      </button>
      <div id={panelId} hidden={!open} className="min-h-0 space-y-2 overflow-y-auto pt-1">
        {opponents.map(player => (
          <div key={player.id} role="group" aria-label={`${player.name} melds`} className="game-hud-surface p-2">
            <p className="mb-1 text-xs text-info">{player.name} · Melds</p>
            <ExposedMelds melds={player.melds} />
          </div>
        ))}
        {children}
        {faanProjection && <FaanMeter projection={faanProjection} minFaan={game.minFaan} />}
        <DiscardReadingPanel game={game} humanPlayerId={humanPlayerId} />
      </div>
    </div>
  );
}
