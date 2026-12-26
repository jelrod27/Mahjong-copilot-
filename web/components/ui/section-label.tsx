import { cn } from '@/lib/utils';

/**
 * Small-caps overline used above a heading or a card section.
 * Game results use a separate centred label flanked by hairlines.
 */

type Tone = 'info' | 'highlight' | 'muted' | 'success';

const TONE_CLASS: Record<Tone, string> = {
  info: 'text-info',
  highlight: 'text-highlight',
  muted: 'text-muted-foreground',
  success: 'text-success',
};

interface SectionLabelProps {
  children: React.ReactNode;
  /** Colour role. Defaults to `info`, the dominant existing usage. */
  tone?: Tone;
  className?: string;
}

export function SectionLabel({ children, tone = 'info', className }: SectionLabelProps) {
  return (
    <p className={cn('font-display text-[10px] tracking-[1.5px]', TONE_CLASS[tone], className)}>
      {children}
    </p>
  );
}
