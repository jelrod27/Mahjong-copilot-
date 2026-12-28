import type { GameState } from '@/models/GameState';

export function discardLabel(game: GameState): string | undefined {
  // A robbable added Kong opens a claim without adding a tile to the pool.
  const claiming = game.turnPhase === 'claim';
  const tile = claiming ? game.lastDiscardedTile : game.discardPile.at(-1);
  if (!tile) return;
  const owner = game.players.find(player => claiming
    ? player.id === game.lastDiscardedBy
    : game.playerDiscards[player.id]?.at(-1)?.id === tile.id);
  return owner && `${owner.name} · ${tile.nameEnglish}`;
}
