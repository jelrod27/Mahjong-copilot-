import { cn } from '@/lib/utils';

/**
 * Horizontal progress bar.
 *
 * Design tokens keep motion consistent across bars. Use the taller `md`
 * track to emphasise overall progress.
 */

type Tone = 'highlight' | 'info' | 'success';
type Size = 'sm' | 'md';
type Track = 'elevated' | 'surface';

const TONE_CLASS: Record<Tone, string> = {
  highlight: 'bg-highlight',
  info: 'bg-info',
  success: 'bg-success',
};

const SIZE_CLASS: Record<Size, string> = {
  sm: 'h-1.5',
  md: 'h-2',
};

/**
 * Track colour is also drifted in the wild — the landing/parlour bars sit on
 * `bg-surface`, the learn/practice bars on `bg-elevated`. Since those two
 * tokens are deliberately different steps of the elevation ladder (plan 025),
 * picking one would visibly recolour half the call sites. Exposed instead.
 */
const TRACK_CLASS: Record<Track, string> = {
  elevated: 'bg-elevated',
  surface: 'bg-surface',
};

interface MeterProps {
  /** Current value. Clamped into [0, max] — callers pass raw ratios. */
  value: number;
  /** Upper bound. Defaults to 100 so callers can pass a percentage directly. */
  max?: number;
  tone?: Tone;
  size?: Size;
  /** Track colour. Defaults to `elevated`, the more common of the two. */
  track?: Track;
  className?: string;
  /** Accessible label. Omit only when an adjacent element already names it. */
  label?: string;
}

export function Meter({
  value,
  max = 100,
  tone = 'highlight',
  size = 'sm',
  track = 'elevated',
  className,
  label,
}: MeterProps) {
  // Guard degenerate inputs before dividing. max = 0 makes the calculation
  // 0/0 = NaN; a negative max is not necessarily non-finite but describes an
  // invalid ARIA range; and NaN slips through Math.min/Math.max untouched.
  // All three would reach the DOM as a non-finite width and bad ARIA values.
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const safeValue = Number.isFinite(value) ? value : 0;
  const clamped = Math.min(Math.max(safeValue, 0), safeMax);
  const percent = (clamped / safeMax) * 100;

  return (
    <div
      className={cn(
        'rounded-full overflow-hidden',
        SIZE_CLASS[size],
        TRACK_CLASS[track],
        className,
      )}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={safeMax}
      aria-label={label}
    >
      <div
        className={cn(
          'h-full rounded-full transition-all duration-slow ease-ds-out',
          TONE_CLASS[tone],
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}
