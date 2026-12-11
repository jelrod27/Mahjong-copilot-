'use client';

import { useCallback, useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useBrowserValue } from '@/hooks/useBrowserValue';
import useGameController, { type TablePreset } from '@/components/game/useGameController';
import GameBoard from '@/components/game/GameBoard';
import GameErrorBoundary from '@/components/game/GameErrorBoundary';
import HandResultScreen from '@/components/game/HandResultScreen';
import MatchOverScreen from '@/components/game/MatchOverScreen';
import VoiceSubtitle from '@/components/game/VoiceSubtitle';
import PlayOnboardingDialog from '@/components/play/PlayOnboardingDialog';
import { TilePaletteProvider } from '@/components/game/TilePaletteContext';
import { TileDisplayProvider } from '@/components/game/TileDisplayContext';
import { PrototypeVariantProvider } from '@/components/game/prototype/PrototypeVariant'; // PROTOTYPE
import { GameMode } from '@/models/MatchState';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setActiveMatchRoster } from '@/store/actions/settingsActions';
import { hasSeenPlayOnboarding } from '@/lib/playOnboarding';
import BootOverlay, { shouldPlayBoot } from '@/components/game/BootOverlay';
import GuidedBoard from '@/components/game/GuidedBoard';
import { track } from '@vercel/analytics';
import FloorDialog from '@/components/parlour/FloorDialog';
import musicEngine from '@/lib/musicEngine';
import { GamePhase } from '@/models/GameState';
import { getFloor, floorSupportCast, isFloorUnlocked, recordFloorAttempt, recordFloorWin } from '@/lib/parlour';
import DailyResultDialog from '@/components/daily/DailyResultDialog';
import { dailyChallenge, sharedOutcome, recordDailyResult, DailyState, DailyResult } from '@/lib/dailyHand';
import { recordCompletedMatch } from '@/lib/completedMatchStats';
import { computeFinalRankings } from '@/engine/matchManager';
import { useEffect, useRef } from 'react';
import { resolveBeginnerAssist } from '@/lib/beginnerAssist';

const URL_DIFFICULTIES = ['easy', 'medium', 'hard'] as const;
const URL_MODES = ['quick', 'full'] as const;

export default function GameContent() {
  const searchParams = useSearchParams();
  // Query-only navigation must not carry a previous table's controller into a new save slot.
  return <GameEntry key={searchParams.toString()} searchParams={searchParams} />;
}

type GameEntryProps = { searchParams: ReturnType<typeof useSearchParams> };

function GameEntry({ searchParams }: GameEntryProps) {
  const rawFloor = searchParams.get('floor');
  const floorDef = rawFloor && /^[1-9]$/.test(rawFloor) ? getFloor(Number(rawFloor)) : undefined;
  const floorUnlocked = useBrowserValue<boolean | null>(
    () => !floorDef || isFloorUnlocked(floorDef.floor),
    floorDef ? null : true,
  );

  if (floorUnlocked === null) {
    return <p className="p-6 text-center text-muted-foreground" role="status">Checking Parlour progress…</p>;
  }
  if (!floorUnlocked) {
    return (
      <div className="mx-auto max-w-sm space-y-4 p-6 text-center">
        <h1 className="font-display text-xl">This floor is locked</h1>
        <p className="text-muted-foreground">Win the earlier floors to unlock this challenge.</p>
        <Link className="ds-btn-accent inline-flex min-h-11 items-center px-4" href="/parlour">
          Back to the Jade Parlour
        </Link>
      </div>
    );
  }
  return <GameSession searchParams={searchParams} floorDef={floorDef} />;
}

function GameSession({ searchParams, floorDef }: GameEntryProps & { floorDef: ReturnType<typeof getFloor> }) {
  const router = useRouter();
  const rawDifficulty = searchParams.get('difficulty');
  const difficulty: (typeof URL_DIFFICULTIES)[number] = (URL_DIFFICULTIES as readonly string[]).includes(
    rawDifficulty ?? '',
  )
    ? (rawDifficulty as (typeof URL_DIFFICULTIES)[number])
    : 'easy';
  const rawMode = searchParams.get('mode');
  const mode: GameMode = (URL_MODES as readonly string[]).includes(rawMode ?? '')
    ? (rawMode as GameMode)
    : 'quick';
  // `minFaan` URL param: only exact '0', '1', or '3' are valid. Strict string
  // match avoids `parseInt` quirks like '3abc' → 3 silently validating.
  const rawMinFaan = searchParams.get('minFaan');
  const minFaan = rawMinFaan === '0' || rawMinFaan === '1' || rawMinFaan === '3'
    ? Number(rawMinFaan)
    : undefined;
  // Daily Hand: ?daily=1 — one seeded single hand, same for everyone today
  const dailyMode = !floorDef && searchParams.get('daily') === '1';
  const [challenge] = useState(() => dailyChallenge(searchParams.get('date')));
  const friend = challenge.date === searchParams.get('date') ? sharedOutcome(searchParams.get('friend')) : null;
  const guided = !dailyMode && !floorDef && searchParams.get('table') === 'guided';
  const tablePreset: TablePreset = guided ? 'guided' : searchParams.get('table') === 'training' ? 'training' : 'standard';
  const isTrainingTable = tablePreset === 'training';
  const effectiveDifficulty = guided || isTrainingTable ? 'easy' : difficulty;
  const effectiveMinFaan = guided || isTrainingTable ? 0 : minFaan;
  const showTutor = useAppSelector((s) => s.settings.showTutor);
  const displayMode = useAppSelector((s) => s.settings.displayMode);
  const liveFaanMeter = useAppSelector((s) => s.settings.liveFaanMeter);
  const gameSpeed = useAppSelector((s) => s.settings.gameSpeed);
  const tileVoice = useAppSelector((s) => s.settings.tileVoice);
  const npcRosterMode = useAppSelector((s) => s.settings.npcRosterMode);
  const npcRoster = useAppSelector((s) => s.settings.npcRoster);
  const dispatch = useAppDispatch();
  const [showOnboarding, setShowOnboarding] = useState(() => !guided && !floorDef && !hasSeenPlayOnboarding());
  const [showPreMatch, setShowPreMatch] = useState(() => !!floorDef);
  const [showBoot, setShowBoot] = useState(() => !guided && !showOnboarding && !showPreMatch && shouldPlayBoot());
  const dismissBoot = useCallback(() => setShowBoot(false), []);
  const paused = showBoot || showOnboarding || showPreMatch;
  const [postMatchDialogDismissed, setPostMatchDialogDismissed] = useState(false);
  const floorResultRecordedRef = useRef(false);

  // Count the attempt once per floor-match mount
  useEffect(() => {
    if (floorDef) recordFloorAttempt(floorDef.floor);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const musicEnabled = useAppSelector((s) => s.settings.musicEnabled);
  const musicVolume = useAppSelector((s) => s.settings.musicVolume);

  const onMatchRosterResolved = useCallback(
    (rosterId: typeof npcRoster) => {
      void dispatch(setActiveMatchRoster(rosterId));
    },
    [dispatch],
  );

  const controller = useGameController(
    effectiveDifficulty,
    guided ? 'single' : mode,
    guided || showTutor,
    !guided && liveFaanMeter,
    effectiveMinFaan,
    tileVoice,
    tablePreset,
    guided ? 'fixed' : npcRosterMode,
    npcRoster,
    guided ? undefined : onMatchRosterResolved,
    floorDef?.floor,
    dailyMode ? challenge : false,
    guided ? 'tutor' : displayMode,
    gameSpeed,
    dailyMode || guided ? undefined : recordCompletedMatch,
    paused,
  );

  const activity = dailyMode ? 'daily' : floorDef ? 'parlour' : tablePreset;
  const firstDiscard = useRef<string | null>(null);
  const handEnded = useRef<string | null>(null);
  const discard = () => {
    const accepted = controller.discardSelected();
    if (accepted && controller.game && firstDiscard.current !== controller.game.id) {
      firstDiscard.current = controller.game.id;
      track('first_manual_discard', { mode: activity });
    }
    return accepted;
  };
  useEffect(() => {
    if (controller.isGameOver && controller.game && handEnded.current !== controller.game.id) {
      handEnded.current = controller.game.id;
      track('hand_ended', { mode: activity });
    }
  }, [controller.isGameOver, controller.game, activity]);

  // Daily Hand outcome: derive from the single hand and record once.
  const [dailyState, setDailyState] = useState<DailyState | null>(null);
  const dailyRecordedRef = useRef(false);
  const dailyMatchOver = dailyMode && controller.isMatchOver && !!controller.match;
  useEffect(() => {
    if (!dailyMatchOver || dailyRecordedRef.current) return;
    dailyRecordedRef.current = true;
    const hand = controller.match!.handResults[0];
    const humanWon = hand?.winnerId === 'human-player';
    const scoreChange = hand?.scoreChanges?.[0] ?? 0;
    const result: DailyResult = {
      outcome: humanWon ? 'win' : hand?.winnerId ? 'loss' : 'draw',
      fan: humanWon ? (hand?.scoringResult?.totalFan ?? 0) : 0,
      points: humanWon ? (hand?.scoringResult?.totalPoints ?? 0) : 0,
      scoreChange,
    };
    setDailyState(challenge.replay
      ? { today: challenge.date, playedToday: true, todayResult: result, streak: 0, bestStreak: 0 }
      : recordDailyResult(result, new Date(challenge.date)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dailyMatchOver]);

  // Floor match outcome: rank 1 in the quick match clears the floor.
  const floorMatchOver = !!floorDef && controller.isMatchOver && !!controller.match;
  const floorHumanWon = floorMatchOver
    ? computeFinalRankings(controller.match!).find(r => r.playerIndex === 0)?.rank === 1
    : false;
  useEffect(() => {
    if (!floorMatchOver || !floorDef || floorResultRecordedRef.current) return;
    floorResultRecordedRef.current = true;
    if (floorHumanWon) {
      const bestFan = Math.max(
        0,
        ...((controller.match?.handResults ?? [])
          .filter(h => h.winnerId === 'human-player')
          .map(h => h.scoringResult?.totalFan ?? 0)),
      );
      recordFloorWin(floorDef.floor, bestFan);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floorMatchOver, floorHumanWon]);

  // Numerals follow the setting, which defers to the table when left on
  // 'auto'. Difficulty is a property of the match rather than of settings, so
  // this is the first place that can see both. Uses the effective difficulty,
  // not the URL's: a training table plays at easy whatever the query string
  // said, and it is the table a learner is most likely to be sitting at.
  const beginnerAssist = useAppSelector((s) => s.settings.beginnerAssist);
  const showNumerals = resolveBeginnerAssist(beginnerAssist, effectiveDifficulty);

  // Wall counts at which the music is at rest and at full pressure.
  const WALL_CALM = 40;
  const WALL_TENSE = 8;

  // === Music: parlour theme during play, danger motif on the last stretch
  // of the wall; intensity rises with the Parlour wing. Stops on unmount.
  const gamePhase = controller.game?.phase;
  const wallLow = !!controller.game &&
    controller.game.phase === GamePhase.PLAYING &&
    controller.game.wall.length <= 8;
  useEffect(() => {
    musicEngine.setEnabled(musicEnabled);
    musicEngine.setVolume(musicVolume / 100);
    if (!musicEnabled) return;
    if (gamePhase !== GamePhase.PLAYING) return;
    const intensity = floorDef ? (floorDef.floor <= 3 ? 0 : floorDef.floor <= 6 ? 1 : 2) : 0;
    musicEngine.play(wallLow ? 'danger' : 'parlour', intensity);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [musicEnabled, musicVolume, wallLow, gamePhase]);

  // Endgame pressure. The wall running down is the one clock every hand shares,
  // so it drives the tempo: nothing at 40 tiles or more, full push by the last
  // eight. Quantised to tenths because this recomputes on every draw and
  // retuning the grid on each one would be churn for an inaudible difference.
  const wallLeft = controller.game?.wall.length ?? WALL_CALM;
  const drive = Math.round(
    Math.min(1, Math.max(0, (WALL_CALM - wallLeft) / (WALL_CALM - WALL_TENSE))) * 10,
  ) / 10;
  useEffect(() => {
    if (gamePhase === GamePhase.PLAYING) musicEngine.setDrive(drive);
  }, [drive, gamePhase]);
  useEffect(() => {
    // Browsers gate the AudioContext until the page has been interacted with.
    // This listener only lifts that block; the effect above decides what
    // plays. The previous version tried to do both from here and could not:
    // it read game state captured at mount, when there was none, so the guard
    // never passed — and `once: true` meant that one failed attempt consumed
    // the listener for good. Clicking anything before the deal finished was
    // enough to lose the music for the whole session.
    const unlock = () => musicEngine.resume();
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);
  useEffect(() => () => musicEngine.stop(), []);

  const floorSeats = floorDef
    ? (() => {
        const [castA, castB] = floorSupportCast(floorDef.floor);
        // Seat indices in the match: 1 = right, 2 = top (rival), 3 = left
        return { right: castA, top: floorDef.rival, left: castB } as const;
      })()
    : undefined;

  if (!controller.game) {
    return (
      <div className="flex h-dvh flex-col items-center justify-center gap-4 bg-background px-6">
        <div
          className="size-12 rounded-full border-2 border-info/30 border-t-info animate-spin"
          aria-hidden
        />
        <div className="text-center">
          <p className="font-display text-sm font-semibold tracking-wide text-foreground">Setting the table</p>
          <p className="mt-1 font-sans text-xs text-muted-foreground">Shuffling tiles and seating opponents…</p>
        </div>
      </div>
    );
  }

  return (
    <GameErrorBoundary>
      <TilePaletteProvider>
        <TileDisplayProvider showNumerals={showNumerals}>
      {showBoot && <BootOverlay onDone={dismissBoot} />}
      <VoiceSubtitle />
      {showOnboarding && (
        <PlayOnboardingDialog onDone={() => setShowOnboarding(false)} />
      )}
      {dailyMode && challenge.replay && !dailyMatchOver && (
        <p className="pointer-events-none fixed inset-x-0 top-1 z-40 mx-auto w-fit rounded bg-background px-3 py-1 text-xs">
          Unscored replay · {challenge.date}
        </p>
      )}
      {isTrainingTable && (
        <div
          className="pointer-events-none fixed left-0 right-0 top-0 z-55 flex justify-center px-3 pt-[max(0.5rem,env(safe-area-inset-top))]"
          aria-hidden
        >
          <span className="rounded-full border border-accent/40 bg-surface/90 px-3 py-1 font-sans text-[10px] text-accent backdrop-blur-xs">
            Training table — relaxed rules, longer claim window
          </span>
        </div>
      )}
      {guided ? (
        <GuidedBoard game={controller.game} controller={controller} onDiscard={discard} />
      ) : (
        <div inert={paused}>
          <PrototypeVariantProvider>
          <GameBoard
            gameState={controller.game}
            match={controller.match}
            humanPlayerId="human-player"
            selectedTileId={controller.selectedTileId}
            suggestedTileId={controller.suggestedTileId}
            tutorAdvice={controller.tutorAdvice}
            tenpaiStatus={controller.tenpaiStatus}
            tileClassifications={controller.tileClassifications}
            heatOverlays={controller.heatOverlays}
            faanProjection={controller.faanProjection}
            onTileSelect={controller.selectTile}
            onSortHand={controller.sortHand}
            onDiscard={discard}
            onKong={controller.declareKong}
            onWin={controller.declareWin}
            onClaimBest={controller.claimBest}
            onSubmitChow={controller.submitChow}
            onPass={controller.pass}
            canDeclareKong={controller.canDeclareKong}
            canDeclareWin={controller.canDeclareWin}
            winShortfall={controller.winShortfall}
            hasClaimOptions={controller.claimOptions.length > 0}
            claimOptions={controller.claimOptions}
            claimTimer={controller.claimTimer}
            claimTimeoutMs={controller.claimTimeoutMs}
            turnTimer={controller.turnTimer}
            turnTimeoutMs={controller.turnTimeout}
            npcSeatsOverride={floorSeats}
          />
          </PrototypeVariantProvider>
        </div>
      )}

      {/* Daily Hand result — replaces the match-over flow */}
      {dailyMatchOver && dailyState && <DailyResultDialog state={dailyState} replay={challenge.replay} friend={friend} />}

      {/* Parlour: rival greets you before the first tile */}
      {floorDef && showPreMatch && !controller.isMatchOver && (
        <FloorDialog
          npcId={floorDef.rival}
          kind="preMatch"
          floorNumber={floorDef.floor}
          floorName={floorDef.name}
          actionLabel="Sit down"
          onAction={() => setShowPreMatch(false)}
        />
      )}

      {/* Parlour: post-match dialogue layers above the standings */}
      {floorDef && floorMatchOver && !postMatchDialogDismissed && (
        <FloorDialog
          npcId={floorDef.rival}
          kind={floorHumanWon ? 'winMatch' : 'loseMatch'}
          floorNumber={floorDef.floor}
          floorName={floorDef.name}
          matchContext={{
            playerScore: controller.match?.playerScores?.[0],
            rivalScore: controller.match?.playerScores?.[2],
            handsPlayed: controller.match?.totalHandsPlayed,
          }}
          actionLabel={
            floorHumanWon
              ? (floorDef.floor < 9 ? `Climb to floor ${floorDef.floor + 1}` : 'Return to the Parlour')
              : 'Challenge again'
          }
          onAction={() => {
            // Full navigation on purpose: same-route pushes would keep the
            // finished match's controller state alive.
            if (floorHumanWon && floorDef.floor >= 9) {
              router.push('/parlour');
            } else {
              const next = floorHumanWon ? floorDef.floor + 1 : floorDef.floor;
              window.location.href = `/play/game?floor=${next}`;
            }
          }}
          secondaryLabel={floorHumanWon ? 'See the table' : 'Back to the Parlour'}
          onSecondary={() => {
            if (floorHumanWon) {
              setPostMatchDialogDismissed(true);
            } else {
              router.push('/parlour');
            }
          }}
        />
      )}

      {/* Between hands — show hand result */}
      {controller.match && controller.isGameOver && ((guided && controller.isMatchOver) || controller.match.phase === 'betweenHands') && (
        <HandResultScreen
          gameState={controller.game}
          match={controller.match}
          scoringResult={controller.scoringResult}
          onContinue={guided ? () => controller.startNewGame('easy', 'single') : controller.continueToNextHand}
        />
      )}

      {/* Match over — show final standings */}
      {controller.isMatchOver && controller.match && !dailyMode && !guided && (!floorDef || postMatchDialogDismissed) && (
        <MatchOverScreen
          match={controller.match}
          onPlayAgain={() => {
            if (floorDef) {
              // Full navigation so the floor remount records attempts and
              // shows pre-match dialogue again
              window.location.href = `/play/game?floor=${floorDef.floor}`;
            } else {
              controller.startNewGame(effectiveDifficulty, mode);
            }
          }}
          onBackToMenu={() => router.push(floorDef ? '/parlour' : '/play')}
        />
      )}
        </TileDisplayProvider>
      </TilePaletteProvider>
    </GameErrorBoundary>
  );
}
