'use client';

import { useState, useEffect } from 'react';
import { useBrowserValue } from '@/hooks/useBrowserValue';
import Link from 'next/link';
import Image from 'next/image';
import { MahjongTile } from '@/components/MahjongTile';
import { track } from '@vercel/analytics';
import styles from './home.module.css';
import { getAllTiles, type Tile } from '@/models/Tile';
import useCompletedLessons from '@/hooks/useCompletedLessons';
import CharacterPortrait from '@/components/npc/CharacterPortrait';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { getParlourProgress } from '@/lib/parlour';
import { getDailyState, gamStreakLine, DailyState } from '@/lib/dailyHand';
import { getCurrentRank, consumeRankUp, PlayerRank } from '@/lib/ranks';
import { canResume } from '@/lib/matchStorage';
import { loadStats } from '@/lib/gameStats';
import soundManager from '@/lib/soundManager';
import { Lightbulb, GraduationCap } from 'lucide-react';
import { Meter } from '@/components/ui/meter';

interface HomeSnapshot {
  randomTile: Tile | null;
  rank: PlayerRank | null;
  floorsLit: number;
  daily: DailyState | null;
  hasSaved: boolean;
  gamesPlayed: number;
}

// Stable identity, and the exact shape the server renders.
const HOME_PLACEHOLDER: HomeSnapshot = {
  randomTile: null,
  rank: null,
  floorsLit: 0,
  daily: null,
  hasSaved: false,
  gamesPlayed: 0,
};

function readHomeSnapshot(): HomeSnapshot {
  const tiles = getAllTiles();
  return {
    randomTile: tiles[Math.floor(Math.random() * tiles.length)],
    rank: getCurrentRank(),
    floorsLit: getParlourProgress().highestCleared,
    daily: getDailyState(),
    hasSaved: canResume(),
    gamesPlayed: loadStats().gamesPlayed,
  };
}

export default function HomePage({ totalLessons, levelCount }: { totalLessons: number; levelCount: number }) {
  const { completedLessons } = useCompletedLessons();
  const { randomTile, rank, floorsLit, daily, hasSaved, gamesPlayed } =
    useBrowserValue(readHomeSnapshot, HOME_PLACEHOLDER);

  const [rankUp, setRankUp] = useState<PlayerRank | null>(null);

  useEffect(() => {
    // consumeRankUp clears the stored promotion as it reads it, so this is a
    // real side effect and has to stay in an effect rather than move to render.
    const up = consumeRankUp();
    if (up) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setRankUp(up);
      soundManager.play('win');
    }
  }, []);

  const lessonsDone = completedLessons.length;
  const learnProgress = totalLessons > 0 ? (lessonsDone / totalLessons) * 100 : 0;

  const gamLine = floorsLit === 0
    ? 'The Parlour only sleeps. Wake it up.'
    : floorsLit >= 9
      ? 'Told you. It only sleeps.'
      : `Floor ${floorsLit} is lit. Keep climbing, kid.`;

  const tileDescription = randomTile?.number
    ? `${randomTile.suit} suit, number ${randomTile.number}`
    : randomTile?.wind
      ? `${randomTile.wind} wind tile`
      : randomTile?.dragon
        ? `${randomTile.dragon} dragon`
        : 'Bonus tile';

  const primaryCtaLabel = hasSaved ? 'Resume your match' : 'Play now';
  const primaryCtaHref = hasSaved ? '/play/game' : '/play/game?table=guided';

  return (
    <div className="space-y-6 animate-slide-up">
      {/* Rank-up ceremony — a transient celebration, so it sits above even the hero */}
      {rankUp && (
        <div className="ds-card-elevated border-highlight/50 p-4 text-center" role="status">
          <p className="font-display text-2xs tracking-[0.3em] text-highlight">RANK UP</p>
          <p className="mt-1 font-display text-lg text-highlight ds-text-glow-strong animate-score-punch">
            {rankUp.name}
          </p>
          <p className="mt-1 font-sans text-xs text-muted-foreground">{rankUp.flavor}</p>
        </div>
      )}

      <section className={styles.hero} aria-label="Harbour Arcade">
        <picture className={styles.artwork}>
          <source media="(max-width: 760px)" srcSet="/harbour/mobile.png" />
          <Image src="/harbour/night.png" width={540} height={295} alt="" unoptimized loading="eager" fetchPriority="high" />
        </picture>
        <div className={styles.intro}>
          <h1>
            <span className={styles.eyebrow}>Play Hong Kong Mahjong online</span>{' '}
            <span className={styles.title}><span className="sr-only">16-Bit Mahjong</span></span>
          </h1>
          <p className={styles.pitch}>
            {hasSaved ? 'Your solo match is saved. Pick up where you left off.'
              : gamesPlayed > 0 ? 'Welcome back. Play a relaxed hand or bring your friends.'
              : 'Pull up a chair. Play a guided hand with three computer rivals or bring your friends.'}
          </p>
          <div className={styles.actions}>
            <Link href={primaryCtaHref} data-testid="home-primary-cta"
              onClick={() => track(hasSaved ? 'Solo resume requested' : 'Guided hand requested')}>
              {primaryCtaLabel}
            </Link>
            <Link href="/multiplayer/lobby">Invite friends</Link>
          </div>
          <p className={styles.note}>{hasSaved ? 'Saved on this device' : 'Free · No sign-up · Untimed first hand'}</p>
          <div className={styles.links}>
            <Link href="/multiplayer/lobby?mode=casual">Find players</Link>
            <Link href="/learn">Learn to play</Link>
            <Link href="/play">Customize</Link>
          </div>
        </div>
      </section>

      {/* The Parlour: ongoing progress. Also carries the rank pill — demoted
          out of the hero, but kept visible here rather than dropped. */}
      <Link href="/parlour" className="block group">
        <Card className="border-l-4 border-l-highlight p-5 transition-all hover:scale-[1.01]">
          <div className="flex items-center gap-4">
            <CharacterPortrait character="gam" emotion="idle" size="sm" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="font-sans text-sm font-medium text-highlight">The Jade Parlour</p>
                <div className="flex shrink-0 items-center gap-2">
                  {rank && (
                    <span className="font-display text-2xs tracking-widest text-info">{rank.name.toUpperCase()}</span>
                  )}
                  <span className="font-display text-xs text-muted-foreground">{floorsLit}/9 lit</span>
                </div>
              </div>
              <p className="mt-1 truncate font-sans text-sm text-foreground">{gamLine}</p>
              <Meter
                className="mt-2"
                value={floorsLit}
                max={9}
                tone="highlight"
                track="surface"
                label="Floors lit"
              />
            </div>
          </div>
        </Card>
      </Link>

      {/* Daily Hand: the appointment */}
      {daily ? (
        <Link href={daily.playedToday ? '/progress' : '/play/game?daily=1'} className="block group">
          <Card className={`border-l-4 p-5 transition-all hover:scale-[1.01] ${
            daily.playedToday ? 'border-l-success' : 'border-l-info'
          }`}>
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <p className="font-sans text-sm font-medium text-info">Daily Hand</p>
                  {daily.streak > 0 && (
                    <Badge variant="secondary" className="bg-highlight/10 border-highlight/30 text-highlight text-2xs font-display h-5">
                      {daily.streak} DAY STREAK
                    </Badge>
                  )}
                </div>
                <p className="mt-1 truncate font-sans text-sm text-foreground">
                  {daily.playedToday && daily.todayResult
                    ? daily.todayResult.outcome === 'win'
                      ? `Today: won with ${daily.todayResult.fan} faan`
                      : daily.todayResult.outcome === 'draw'
                        ? 'Today: a draw — the wall ran dry'
                        : 'Today: the table took this one'
                    : 'One seeded hand. Same deal as every player in the world.'}
                </p>
                <p className="mt-0.5 truncate font-sans text-xs text-muted-foreground">
                  {gamStreakLine(daily)}
                </p>
              </div>
              <span className={`shrink-0 font-display text-2xs ${daily.playedToday ? 'text-success' : 'text-info'}`}>
                {daily.playedToday ? 'DONE' : 'PLAY'}
              </span>
            </div>
          </Card>
        </Link>
      ) : (
        <Card aria-hidden="true" className="border-l-4 p-5">
          <div className="h-5" />
          <div className="mt-1 h-5" />
          <div className="mt-0.5 h-4" />
        </Card>
      )}

      {/* Dashboard Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-4">
          <h2 className="font-display text-2xs text-info uppercase tracking-[0.3em] ml-1">
            KEEP LEARNING
          </h2>

          <Link href="/learn" className="block group">
            <Card className="border-l-4 border-l-info hover:border-info/60 transition-all hover:scale-[1.01] p-5">
              <div className="flex items-center gap-5">
                <div className="w-12 h-12 rounded-sm bg-info/10 border-2 border-info/40 flex items-center justify-center shrink-0 group-hover:bg-info/20 transition-colors">
                  <GraduationCap size={24} className="text-info" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-3 mb-1">
                    <span className="font-sans text-sm font-medium text-highlight">
                      Lessons
                    </span>
                    {lessonsDone === 0 && (
                      <Badge variant="cyan" className="text-2xs font-display tracking-tighter h-5">
                        START HERE
                      </Badge>
                    )}
                  </div>
                  <p className="text-base font-medium text-foreground font-sans">
                    {lessonsDone}/{totalLessons} lessons across {levelCount} levels
                  </p>
                  <Meter
                    className="mt-2"
                    value={learnProgress}
                    tone="info"
                    track="surface"
                    label="Lessons completed"
                  />
                </div>
              </div>
            </Card>
          </Link>

          <Link href="/practice" className="block group">
            <Card className="border-l-4 border-l-accent hover:border-accent/60 transition-all hover:scale-[1.01] p-5">
              <p className="font-sans text-sm font-medium text-accent mb-1">Practice</p>
              <p className="font-sans text-sm text-muted-foreground">
                Quizzes and guided play to sharpen what the floors teach.
              </p>
            </Card>
          </Link>
        </div>

        {/* Sidebar Column */}
        <div className="lg:col-span-4 space-y-4">
          <h2 className="font-display text-2xs text-info uppercase tracking-[0.3em] ml-1">
            TILE OF THE DAY
          </h2>
          <Card className="flex flex-col items-center text-center p-6 bg-linear-to-b from-elevated/40 to-transparent border-border/10">
            <div className="mb-4 flex h-[112px] hover:rotate-3 transition-transform cursor-help">
              {randomTile && <MahjongTile tile={randomTile} width={80} height={112} />}
            </div>
            <p className="min-h-[1lh] text-xl font-medium text-foreground mb-1 font-sans">
              {randomTile?.nameEnglish ?? ''}
            </p>
            <p className="min-h-[1lh] text-2xl text-highlight font-sans mb-3 ds-text-glow">
              {randomTile?.nameChinese ?? ''}
            </p>
            <Badge variant="secondary" className="bg-surface/50 border-border/20 text-muted-foreground text-2xs uppercase tracking-widest px-3 py-1">
              {tileDescription}
            </Badge>
          </Card>

          <Card className="bg-highlight/5 border-highlight/20 p-5">
            <div className="flex gap-3">
              <Lightbulb size={18} className="text-highlight shrink-0 mt-0.5" />
              <p className="text-sm text-foreground/80 leading-relaxed font-sans">
                The <span className="text-highlight font-medium">1 Bamboo</span> tile often features a
                bird. Don&apos;t look for sticks!
              </p>
            </div>
          </Card>
        </div>
      </div>

      <nav aria-label="More ways to play" className="flex flex-wrap justify-center gap-x-8 gap-y-4 text-sm font-semibold text-highlight">
        <Link href="/reference/rules" className="underline underline-offset-4">Hong Kong Mahjong rules</Link>
        <Link href="/daily" className="underline underline-offset-4">How the Daily Hand works</Link>
        <Link href="/leaderboard" className="underline underline-offset-4">Club Cups &amp; standings</Link>
        <Link href="/cosmetics" className="underline underline-offset-4">Seasonal tile collection</Link>
      </nav>
      <p className="text-center">
        <Link
          href="/progress"
          className="font-display text-2xs tracking-[0.2em] text-muted-foreground transition-colors hover:text-highlight"
        >
          LOCAL PROGRESS
        </Link>
      </p>
    </div>
  );
}
