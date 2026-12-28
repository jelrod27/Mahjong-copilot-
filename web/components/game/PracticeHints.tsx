'use client';

import { memo } from 'react';
import type { GameState } from '@/models/GameState';
import { calculateShanten } from '@/engine/winDetection';
import { countVisibleTiles, isSafeTile } from '@/engine/ai/aiUtils';

interface PracticeHintsProps {
  game: GameState;
  humanPlayerIndex: number;
  canDeclareWin: boolean;
}

function PracticeHints({ game, humanPlayerIndex, canDeclareWin }: PracticeHintsProps) {
  const { hand, melds } = game.players[humanPlayerIndex];
  const shanten = calculateShanten(hand, melds);
  const distance = shanten < 0
    ? canDeclareWin ? 'Winning hand' : 'Complete shape'
    : shanten === 0 ? 'Tenpai' : `${shanten} away`;
  const visible = countVisibleTiles(game, humanPlayerIndex);
  const safe = hand.filter(tile => isSafeTile(tile, game, humanPlayerIndex, visible));
  const names = [...new Set(safe.map(tile => tile.nameEnglish))];

  return (
    <div className="game-hud-surface space-y-2 p-3 text-sm">
      <p className="font-medium text-info">Practice hints</p>
      <p>Distance to win · <strong>{distance}</strong></p>
      <p>Lower-risk discards in hand</p>
      <p className="text-muted-foreground">{names.join(', ') || 'None yet'}</p>
    </div>
  );
}

export default memo(PracticeHints);
