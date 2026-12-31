import type { GameState } from '@/models/GameState';

export function discardLabel(game: GameState, includeChinese = false): string | undefined {
  // A robbable added Kong opens a claim without adding a tile to the pool.
  const claiming = game.turnPhase === 'claim';
  const tile = claiming ? game.lastDiscardedTile : game.discardPile.at(-1);
  if (!tile) return;
  const owner = game.players.find(player => claiming
    ? player.id === game.lastDiscardedBy
    : game.playerDiscards[player.id]?.at(-1)?.id === tile.id);
  const name = includeChinese ? `${tile.nameChinese} ${tile.nameEnglish}` : tile.nameEnglish;
  return owner && `${owner.name} · ${name}`;
}
