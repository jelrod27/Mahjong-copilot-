'use client';

import { Tile } from '@/models/Tile';
import RetroTile from './RetroTile';

interface ChowSelectorProps {
  /** Each option is a 2-tile array (from hand) that pairs with the discarded tile */
  options: Tile[][];
  discardedTile: Tile;
  onSelect: (tilesFromHand: Tile[]) => void;
  onPass: () => void;
}

/**
 * Inline selector shown when multiple chow combinations are possible.
 * Each choice shows the 3-tile sequence (2 from hand + discarded) with the discarded tile highlighted.
 */
export default function ChowSelector({ options, discardedTile, onSelect, onPass }: ChowSelectorProps) {
  return (
    <div className="space-y-1 roomy:space-y-2 roomy:py-2 roomy:px-2">
      <div className="text-center mb-1">
        <p className="font-display text-[10px] roomy:text-xs text-info">
          Choose your Chow:
        </p>
        <p className="sr-only roomy:not-sr-only font-sans text-[10px] text-muted-foreground mt-0.5 px-2">
          A Chow reveals part of your hand — pick the sequence that best fits your shape, or pass to stay concealed.
        </p>
      </div>
      <div className="flex flex-wrap justify-center items-center gap-1 roomy:gap-2 [--tile-base-w:20px] roomy:[--tile-base-w:32px]">
        {options.map((handTiles, i) => {
          const fullSeq = [...handTiles, discardedTile].sort(
            (a, b) => (a.number ?? 0) - (b.number ?? 0)
          );
          return (
            <button
              key={i}
              type="button"
              className="flex items-center gap-px px-0.5 roomy:px-3 py-1 roomy:py-1.5 rounded border-2 border-border/40 hover:border-info/60 hover:bg-info/10 transition-colors min-h-[44px]"
              onClick={() => onSelect(handTiles)}
            >
              {fullSeq.map(tile => (
                <RetroTile
                  key={tile.id}
                  tile={tile}
                  size="sm"
                  isLastDiscarded={tile.id === discardedTile.id}
                />
              ))}
            </button>
          );
        })}
        <button
          type="button"
          data-testid="chow-pass-button"
          className="ds-btn min-h-[44px] border-border/50 bg-background/50 px-3 roomy:px-6 py-2 font-sans text-sm font-semibold text-muted-foreground backdrop-blur-xs hover:text-foreground"
          onClick={onPass}
        >
          Pass
        </button>
      </div>
    </div>
  );
}
