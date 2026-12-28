'use client';

import { TutorAdvice } from '@/engine/types';
import { Sparkles, Lightbulb, Info, GraduationCap } from 'lucide-react';
import UncleGamCoach, { type LiveTipCoachContext } from './UncleGamCoach';

interface TutorPanelProps {
  advice: TutorAdvice;
  coachContext: Omit<LiveTipCoachContext, 'tutorMessage' | 'adviceType'>;
}

export default function TutorPanel({ advice, coachContext }: TutorPanelProps) {
  const { Icon, color, title } = advice.type === 'discard'
    ? { Icon: Lightbulb, color: 'text-highlight', title: 'Discard tip' }
    : advice.type === 'claim'
      ? { Icon: Sparkles, color: 'text-info', title: 'Claim window' }
      : { Icon: Info, color: 'text-accent', title: 'Table read' };

  return (
    <div className="animate-slide-up">
      <div className="relative overflow-hidden rounded-xl border border-border/30 game-hud-surface">
        <div className="pointer-events-none absolute inset-0 bg-linear-to-br from-highlight/6 via-transparent to-info/6" aria-hidden />
        <div className="relative flex items-start gap-3 p-3 md:gap-4 md:p-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-border/40 bg-surface/80 md:h-12 md:w-12">
            <GraduationCap className="h-5 w-5 text-highlight md:h-6 md:w-6" strokeWidth={1.75} aria-hidden />
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Icon size={18} className={color} aria-hidden />
              <span className="font-display text-[9px] font-semibold uppercase tracking-[0.16em] text-foreground md:text-[10px]">
                {title}
              </span>
            </div>
            <p className="font-sans text-xs leading-relaxed text-foreground/95 md:text-sm">
              {advice.message}
            </p>
            <UncleGamCoach
              key={advice.message}
              mode="live-tip"
              context={{
                ...coachContext,
                tutorMessage: advice.message,
                adviceType: advice.type,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
