'use client';

import Link from 'next/link';
import { TrendingUp } from 'lucide-react';
import { loadStats, GameStats, QuizMode } from '@/lib/gameStats';
import { getDailyState, type DailyState } from '@/lib/dailyHand';
import { getAchievements, Achievement } from '@/lib/achievements';
import { useBrowserValue } from '@/hooks/useBrowserValue';
import { EmptyState } from '@/components/ui/empty-state';
import { LoadingState } from '@/components/ui/loading-state';

const QUIZ_LABELS: Record<QuizMode, string> = {
  'tile-quiz': 'Tile Quiz',
  'scoring-quiz': 'Scoring Quiz',
  'hand-recognition': 'Hand Recognition',
};

function StatCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="ds-panel p-3 text-center">
      <div className="font-display text-[9px] text-muted-foreground mb-1">{label}</div>
      <div className="font-display text-sm text-highlight ds-text-glow">{value}</div>
      {sub && <div className="font-sans text-xs text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
}

function PlacementBar({ counts }: { counts: [number, number, number, number] }) {
  const total = counts.reduce((a, b) => a + b, 0);
  if (total === 0) return null;

  const colors = ['bg-highlight', 'bg-info', 'bg-foreground', 'bg-muted-foreground'];
  const labels = ['1st', '2nd', '3rd', '4th'];

  return (
    <div>
      <div className="flex h-4 rounded overflow-hidden mb-1">
        {counts.map((count, i) => {
          const pct = (count / total) * 100;
          if (pct === 0) return null;
          return (
            <div
              key={i}
              className={`${colors[i]} transition-all duration-500`}
              style={{ width: `${pct}%` }}
            />
          );
        })}
      </div>
      <div className="flex justify-between font-sans text-xs text-muted-foreground">
        {labels.map((label, i) => (
          <span key={i}>{label}: {counts[i]}</span>
        ))}
      </div>
    </div>
  );
}

function WinBreakdown({ title, rows, showRate }: {
  title: string;
  rows: { label: string; played: number; won: number }[];
  showRate?: boolean;
}) {
  return (
    <div className="ds-panel p-3">
      <div className="font-display text-[9px] text-info mb-2">{title}</div>
      <div className="space-y-1">
        {rows.map(({ label, played, won }) => played === 0 ? null : (
          <div key={label} className="flex justify-between font-sans text-sm">
            <span className="text-foreground capitalize">{label}</span>
            <span className="text-muted-foreground">
              {won}/{played} won{showRate && ` (${Math.round((won / played) * 100)}%)`}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// Stable identity: useSyncExternalStore compares snapshots by reference.
const NO_ACHIEVEMENTS: Achievement[] = [];

function DailyHandProgress({ todayResult: result, streak, bestStreak }: DailyState) {
  const change = result?.scoreChange ?? 0;
  const signedPoints = `${change > 0 ? '+' : change < 0 ? '−' : ''}${Math.abs(change)} points`;

  return (
    <section aria-labelledby="daily-hand-heading" className="ds-panel mb-4 space-y-3 p-3">
      <h2 id="daily-hand-heading" className="font-display text-sm text-info">Daily Hand</h2>
      {result ? (
        <div>
          <p className="text-xs text-muted-foreground">Today&apos;s result</p>
          <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
            <span className="font-semibold">{result.outcome === 'win' ? 'Win' : result.outcome === 'draw' ? 'Draw' : 'Loss'}</span>
            <span className="text-muted-foreground">{signedPoints}</span>
          </div>
        </div>
      ) : (
        <Link href="/play/game?daily=1" className="ds-btn-accent inline-flex min-h-11 items-center px-3 text-sm">
          Play today&apos;s hand
        </Link>
      )}
      <dl className="grid grid-cols-2 gap-2 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">Current streak</dt>
          <dd>{streak} {streak === 1 ? 'day' : 'days'}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Best streak</dt>
          <dd>{bestStreak} {bestStreak === 1 ? 'day' : 'days'}</dd>
        </div>
      </dl>
    </section>
  );
}

export default function ProgressPage() {
  const stats = useBrowserValue<GameStats | null>(loadStats, null);
  const daily = useBrowserValue<DailyState | null>(getDailyState, null);
  const achievements = useBrowserValue<Achievement[]>(getAchievements, NO_ACHIEVEMENTS);

  if (!stats) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingState label="Loading…" />
      </div>
    );
  }

  const winRate = stats.gamesPlayed > 0
    ? Math.round((stats.gamesWon / stats.gamesPlayed) * 100)
    : 0;

  // Average over games that actually recorded a placement, not over
  // gamesPlayed. A match that increments gamesPlayed without contributing a
  // placement (abandoned, or finished without a ranking) would otherwise widen
  // the denominator and make the average read better than reality.
  const placementTotal = stats.placementCounts.reduce((sum, n) => sum + n, 0);

  const avgPlacement = placementTotal > 0
    ? (
        (stats.placementCounts[0] * 1 +
         stats.placementCounts[1] * 2 +
         stats.placementCounts[2] * 3 +
         stats.placementCounts[3] * 4) / placementTotal
      ).toFixed(1)
    : '-';

  const hasPlayed = stats.gamesPlayed > 0;
  const quizEntries = (Object.entries(stats.quizzes ?? {}) as [QuizMode, { played: number; best: number; lastScore: number }][])
    .filter(([, s]) => s && s.played > 0);
  const hasQuizzed = quizEntries.length > 0;

  return (
    <div className="min-h-screen px-4 py-8 max-w-md mx-auto">
      <div className="text-center mb-6">
        <TrendingUp size={32} className="text-highlight mx-auto mb-2" />
        <h1 className="font-display text-sm text-info ds-text-glow mb-1">YOUR PROGRESS</h1>
        <div className="font-sans text-xs text-muted-foreground">
          Track your mahjong journey
        </div>
      </div>

      {daily && <DailyHandProgress {...daily} />}

      {hasQuizzed && (
        <div className="ds-panel p-3 mb-4" data-testid="quiz-stats">
          <div className="font-display text-[9px] text-info mb-2">PRACTICE QUIZZES</div>
          <div className="space-y-1">
            {quizEntries.map(([mode, s]) => (
              <div key={mode} className="flex justify-between font-sans text-sm">
                <span className="text-foreground">{QUIZ_LABELS[mode]}</span>
                <span className="text-muted-foreground">
                  <span className="text-highlight">{s.best}/10 best</span>
                  <span className="mx-1">&middot;</span>
                  {s.played} played
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!hasPlayed ? (
        <div className="ds-panel p-6">
          <EmptyState
            title={daily?.playedToday ? 'NO SOLO OR PARLOUR MATCHES YET' : 'NO GAMES YET'}
            body="Play a solo or Parlour match to start tracking match stats."
            className="px-0 py-0"
            action={
              <Link href="/play" className="inline-block ds-btn-success font-display text-xs">
                [ PLAY NOW ]
              </Link>
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <StatCard label="GAMES" value={stats.gamesPlayed} />
            <StatCard label="WINS" value={stats.gamesWon} sub={`${winRate}% rate`} />
            <StatCard label="AVG PLACE" value={avgPlacement} sub="out of 4" />
          </div>

          <div className="ds-panel p-3">
            <div className="font-display text-[9px] text-info mb-2">PLACEMENT DISTRIBUTION</div>
            <PlacementBar counts={stats.placementCounts} />
          </div>

          {stats.bestFan > 0 && (
            <div className="ds-panel p-3 text-center">
              <div className="font-display text-[9px] text-highlight mb-1">BEST HAND</div>
              <div className="font-display text-sm text-accent ds-text-glow">
                {stats.bestHandName ?? `${stats.bestFan} Fan`}
              </div>
              <div className="font-sans text-xs text-muted-foreground mt-0.5">
                {stats.bestFan} fan
              </div>
            </div>
          )}

          <WinBreakdown
            title="BY DIFFICULTY"
            rows={(['easy', 'medium', 'hard'] as const).map(d => ({ ...stats.byDifficulty[d], label: d }))}
            showRate
          />
          <WinBreakdown
            title="BY MODE"
            rows={(['quick', 'full'] as const).map(m => ({ ...stats.byMode[m], label: `${m} game` }))}
          />

          <div className="ds-panel p-3 text-center">
            <div className="font-display text-[9px] text-muted-foreground mb-1">TOTAL HANDS PLAYED</div>
            <div className="font-display text-sm text-info">{stats.totalHandsPlayed}</div>
          </div>
        </div>
      )}
      {achievements.length > 0 && (
        <div className="mt-6">
          <h2 className="font-display text-[10px] text-info uppercase tracking-[0.3em] mb-3">
            BADGES
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {achievements.map(a => (
              <div
                key={a.id}
                className={`ds-card flex items-center gap-3 p-3 ${a.earned ? 'border-highlight/40' : 'opacity-40'}`}
                data-testid={`badge-${a.id}`}
              >
                <span
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border-2 font-display text-base ${
                    a.earned
                      ? 'border-highlight/60 bg-highlight/10 text-highlight ds-text-glow'
                      : 'border-border/40 bg-surface/40 text-muted-foreground'
                  }`}
                  aria-hidden
                >
                  {a.glyph}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-display text-[11px] text-foreground">{a.name}</p>
                  <p className="font-sans text-[10px] leading-snug text-muted-foreground">
                    {a.earned ? a.flavor : 'Locked'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

    </div>
  );
}
