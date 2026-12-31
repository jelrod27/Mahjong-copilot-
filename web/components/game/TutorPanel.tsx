'use client';

import { TutorAdvice } from '@/engine/types';
import { Sparkles, Lightbulb, Info } from 'lucide-react';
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
    <div className="game-hud-surface grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1 px-3 py-2">
      <div className="flex items-center gap-1.5 text-xs font-semibold">
        <Icon size={15} className={color} aria-hidden />
        {title}
      </div>
      <p className="col-span-full row-start-2 text-sm leading-5 text-foreground">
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
  );
}
