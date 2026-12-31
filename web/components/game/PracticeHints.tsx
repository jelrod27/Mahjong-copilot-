'use client';

import { memo } from 'react';
import type { GameState } from '@/models/GameState';
import { calculateShanten } from '@/engine/winDetection';
import { countVisibleTiles, isSafeTile } from '@/engine/ai/aiUtils';

export function lowerRiskDiscards(game: GameState, humanPlayerIndex: number) {
  const visible = countVisibleTiles(game, humanPlayerIndex);
  return new Set(game.players[humanPlayerIndex].hand
    .filter(tile => isSafeTile(tile, game, humanPlayerIndex, visible))
    .map(tile => tile.id));
}

interface PracticeHintsProps {
  lowerRiskIds: ReadonlySet<string>;
  game: GameState;
  humanPlayerIndex: number;
  canDeclareWin: boolean;
}

function PracticeHints({ game, humanPlayerIndex, lowerRiskIds, canDeclareWin }: PracticeHintsProps) {
  const { hand, melds } = game.players[humanPlayerIndex];
  const shanten = calculateShanten(hand, melds);
  const distance = shanten < 0
    ? canDeclareWin ? 'Winning hand' : 'Complete shape'
    : shanten === 0 ? 'Tenpai' : `${shanten} away`;
  const names = hand.filter(tile => lowerRiskIds.has(tile.id)).map(tile => tile.nameEnglish);

  return (
    <div className="game-hud-surface space-y-2 p-3 text-sm">
      <p className="font-medium text-info">Practice hints</p>
      <p>Distance to win · <strong>{distance}</strong></p>
      <p className="font-medium text-info">Lower claim risk · {names.length}</p>
      <p>{names.length ? names.join(', ') : 'No tiles marked Low yet.'}</p>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Low marks tiles with all four copies visible to you. A claim is still possible.
        The star is the coach’s discard suggestion.
      </p>
    </div>
  );
}

export default memo(PracticeHints);
