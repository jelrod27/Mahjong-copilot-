'use client';

import { Tile, TileType, TileSuit, WindTile, DragonTile, isHiddenTile } from '@/models/Tile';
import { tileArtSrc } from '@/lib/tileArt';
import { TILE_PALETTES, DEFAULT_TILE_PALETTE } from '@/lib/cosmetics';

interface MahjongTileProps {
  tile: Tile;
  width?: number;
  height?: number;
  showBack?: boolean;
  isSelected?: boolean;
  isSuggested?: boolean;
  onPress?: () => void;
  borderColor?: string;
}

const DEFAULT_PALETTE = TILE_PALETTES[DEFAULT_TILE_PALETTE];

function getSuitColor(suit: TileSuit): string {
  return DEFAULT_PALETTE.suitColors[suit] || '#5c4632';
}

function buildTextSymbol(tile: Tile): string {
  switch (tile.type) {
    case TileType.SUIT:
      return tile.number?.toString() || '';
    case TileType.HONOR:
      if (tile.wind) {
        const windSymbols: Record<WindTile, string> = {
          [WindTile.EAST]: '東',
          [WindTile.SOUTH]: '南',
          [WindTile.WEST]: '西',
          [WindTile.NORTH]: '北',
        };
        return windSymbols[tile.wind] || '';
      } else if (tile.dragon) {
        const dragonSymbols: Record<DragonTile, string> = {
          [DragonTile.RED]: '中',
          [DragonTile.GREEN]: '發',
          [DragonTile.WHITE]: '白',
        };
        return dragonSymbols[tile.dragon] || '';
      }
      return '';
    case TileType.BONUS:
      return tile.flower || tile.season || '';
    default:
      return '';
  }
}

function safeTileArtSrc(tile: Tile): string | null {
  if (isHiddenTile(tile)) return null;
  try {
    return tileArtSrc(tile);
  } catch {
    return null;
  }
}

export const MahjongTile: React.FC<MahjongTileProps> = ({
  tile,
  width = 60,
  height = 90,
  showBack = false,
  isSelected = false,
  isSuggested = false,
  onPress,
}) => {
  const suitColor = getSuitColor(tile.suit);
  const artSrc = showBack ? null : safeTileArtSrc(tile);
  const symbol = buildTextSymbol(tile);
  const isFaceDown = showBack || isHiddenTile(tile);

  const containerClass = `
    relative inline-flex flex-col overflow-hidden rounded-sm
    ${isSelected ? 'scale-105 z-10' : 'hover:scale-102'}
    ${isSuggested && !isSelected ? 'ring-2 ring-highlight animate-pulse-gold' : ''}
    transition-all duration-200 ease-out cursor-pointer group
  `;

  // Shared ivory parlour chassis matching RetroTile's default palette
  const tileFaceColor = DEFAULT_PALETTE.faceBg;
  const tileSideColor = '#d3c9b5';
  const tileEdgeColor = '#ede4d3';

  const content = isFaceDown ? (
    <div
      className="flex items-center justify-center bg-success relative border-2 border-success/30"
      style={{
        width,
        height,
        boxShadow: '0 4px 0 0 #1a7a5a, 4px 4px 0 0 #125a42',
      }}
    >
      <div className="absolute inset-0 bg-linear-to-tr from-transparent via-white/10 to-transparent pointer-events-none" />
      <span className="ds-text-glow-strong" style={{ fontSize: width * 0.4 }}>🀄</span>
    </div>
  ) : (
    <div
      className="flex flex-col relative"
      style={{
        width,
        height,
        background: `linear-gradient(145deg, ${tileFaceColor} 0%, ${tileFaceColor}dd 100%)`,
        boxShadow: isSelected
          ? `0 6px 0 0 ${tileSideColor}, 6px 6px 0 0 rgba(0,0,0,0.4), 0 0 15px rgba(245, 183, 49, 0.4)`
          : isSuggested
            ? `0 4px 0 0 ${tileSideColor}, 4px 4px 0 0 rgba(245, 183, 49, 0.4)`
            : `0 4px 0 0 ${tileSideColor}, 4px 4px 0 0 rgba(0,0,0,0.3)`,
        transform: isSelected ? 'translateY(-2px)' : 'none',
      }}
    >
      {/* Top highlighting edge */}
      <div className="absolute top-0 left-0 right-0 h-[2px]" style={{ backgroundColor: tileEdgeColor }} />

      {/* Gloss overlay */}
      <div className="absolute inset-0 bg-linear-to-br from-white/20 via-transparent to-black/5 pointer-events-none" />

      {/* Suit color indicator stripe matching RetroTile */}
      <div className="w-full shrink-0" style={{ height: DEFAULT_PALETTE.stripeHeight, backgroundColor: suitColor }} />

      {/* Learner corner pip so study surfaces connect numeral/symbol directly with carved art */}
      {symbol && (
        <span
          className="absolute left-1 top-1.5 z-10 font-sans font-bold leading-none select-none"
          style={{
            fontSize: Math.max(9, Math.round(width * 0.19)),
            color: suitColor,
          }}
        >
          {symbol}
        </span>
      )}

      {/* Unified carved tile artwork (same SVG set as RetroTile) */}
      <div className="flex flex-1 min-h-0 flex-col items-center justify-center px-1 pt-2 pb-1 z-10">
        {artSrc ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={artSrc}
            alt=""
            aria-hidden
            draggable={false}
            className="min-h-0 flex-1 w-full object-contain select-none"
          />
        ) : (
          <span
            className="font-bold leading-none drop-shadow-xs"
            style={{ fontSize: width * 0.36, color: suitColor }}
          >
            {symbol}
          </span>
        )}
        {width > 50 && (
          <span
            className="mt-0.5 shrink-0 text-center text-[#4a3b2c] font-sans font-medium leading-tight line-clamp-1 uppercase tracking-tighter"
            style={{ fontSize: Math.max(8, width * 0.13), maxWidth: width - 8 }}
          >
            {tile.nameEnglish}
          </span>
        )}
      </div>

      {/* Selection border highlight */}
      {isSelected && (
        <div className="absolute inset-0 border-2 border-highlight/50 rounded-sm animate-pulse-gold pointer-events-none" />
      )}
      {/* Suggestion highlight when not selected */}
      {isSuggested && !isSelected && (
        <div className="absolute inset-0 border-2 border-info/40 rounded-sm pointer-events-none" />
      )}
    </div>
  );

  const ariaLabel = isFaceDown ? 'Face-down tile' : `Mahjong tile: ${tile.nameEnglish}`;

  if (onPress) {
    return (
      <button onClick={onPress} aria-label={ariaLabel} className={containerClass} type="button">
        {content}
      </button>
    );
  }

  return (
    <div role="img" aria-label={ariaLabel} className={containerClass}>
      {content}
    </div>
  );
};

interface TileHandProps {
  tiles: Tile[];
  tileWidth?: number;
  tileHeight?: number;
  onTilePress?: (tile: Tile) => void;
  selectedTile?: Tile;
}

export const TileHand: React.FC<TileHandProps> = ({
  tiles,
  tileWidth = 50,
  tileHeight = 75,
  onTilePress,
  selectedTile,
}) => {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1">
      {tiles.map((tile) => (
        <MahjongTile
          key={tile.id}
          tile={tile}
          width={tileWidth}
          height={tileHeight}
          isSelected={selectedTile?.id === tile.id}
          onPress={onTilePress ? () => onTilePress(tile) : undefined}
        />
      ))}
    </div>
  );
};

interface CompactTileProps {
  tile: Tile;
  size?: number;
}

export const CompactTile: React.FC<CompactTileProps> = ({ tile, size = 40 }) => {
  return <MahjongTile tile={tile} width={size} height={size * 1.5} />;
};

export default MahjongTile;
