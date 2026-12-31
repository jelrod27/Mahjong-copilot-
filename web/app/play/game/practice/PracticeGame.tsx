'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAppSelector } from '@/store/hooks';
import { getRoster } from '@/lib/cosmetics';
import useGameController from '@/components/game/useGameController';
import { useTileVoicePreference } from '@/components/game/useTileVoiceCallouts';
import VoiceSubtitle from '@/components/game/VoiceSubtitle';
import GameBoard from '@/components/game/GameBoard';
import GameOverScreen from '@/components/game/GameOverScreen';

export default function PracticeGame() {
  const router = useRouter();
  const [showHints, setShowHints] = useState(true);
  // Keep the table and seat portraits on the same cast, even if settings
  // hydrate after the deal. Practice must not advance the solo rotation.
  const configuredRoster = useAppSelector(state => state.settings.npcRoster);
  const [roster] = useState(configuredRoster);
  const tileVoice = useTileVoicePreference();
  const controller = useGameController(
    'easy', 'quick', showHints, true, undefined, tileVoice, 'practice', 'fixed', roster,
  );

  if (!controller.game) {
    return (
      <div className="h-dvh flex items-center justify-center">
        <div className="font-display text-info ds-text-glow text-sm">
          DEALING TILES<span className="animate-blink">...</span>
        </div>
      </div>
    );
  }

  return (
    <>
      {tileVoice !== 'off' && <VoiceSubtitle />}
      <GameBoard
        confirmLeave={controller.confirmLeave}
        gameState={controller.game}
        npcSeatsOverride={getRoster(roster).seats}
        humanPlayerId="human-player"
        selectedTileId={controller.selectedTileId}
        suggestedTileId={controller.suggestedTileId}
        tutorAdvice={controller.tutorAdvice}
        practice={{ showHints, onToggle: () => setShowHints(value => !value) }}
        onSortHand={controller.sortHand}
        onTileSelect={controller.selectTile}
        onDiscard={controller.discardSelected}
        onKong={controller.declareKong}
        onWin={controller.declareWin}
        onClaimBest={controller.claimBest}
        onSubmitChow={controller.submitChow}
        onPass={controller.pass}
        canDeclareKong={controller.canDeclareKong}
        kongOptions={controller.kongOptions}
        canDeclareWin={controller.canDeclareWin}
        winShortfall={controller.winShortfall}
        claimOptions={controller.claimOptions}
        claimTimeoutMs={controller.claimTimeoutMs}
      />

      {controller.isGameOver && (
        <GameOverScreen
          gameState={controller.game}
          scoringResult={controller.scoringResult}
          onPlayAgain={() => controller.startNewGame('easy')}
          onBackToMenu={() => router.replace('/practice')}
        />
      )}
    </>
  );
}
