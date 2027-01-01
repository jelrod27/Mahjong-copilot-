import type { Tile } from '@/models/Tile';
import RetroTile from './game/RetroTile';

const bonusNames: Record<string, string> = {
  flower_1: '梅', flower_2: '蘭', flower_3: '菊', flower_4: '竹',
  season_1: '春', season_2: '夏', season_3: '秋', season_4: '冬',
};

export function chineseName(tile: Tile) {
  return bonusNames[tile.id] ?? tile.nameChinese;
}

export default function TileExamples({ tiles }: { tiles: Tile[] }) {
  return (
    <div className="@container">
      <div className={`grid gap-x-2 gap-y-4 [--tile-base-w:3rem] ${
        tiles.length === 4 || tiles.length === 8
          ? 'grid-cols-2 @lg:grid-cols-4 @5xl:grid-cols-8'
          : 'grid-cols-3 @md:grid-cols-6 @4xl:grid-cols-9'
      }`}>
        {tiles.map((tile, i) => (
          <figure key={i} className="flex min-w-0 flex-col items-center gap-2 text-center">
            <RetroTile tile={tile} />
            <figcaption className="text-balance text-sm leading-snug [overflow-wrap:anywhere]">
              <span className="block text-info" lang="zh-Hant">{chineseName(tile)}</span>
              <span aria-hidden className={tile.number ? 'block max-w-[10ch]' : undefined}>{tile.nameEnglish}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </div>
  );
}
