'use client';

import { useLayoutEffect, useRef } from 'react';
import { Tile } from '@/models/Tile';
import RetroTile from './RetroTile';

export interface KongOption {
  kind: 'concealed' | 'addToPung';
  /** Representative tile passed to DECLARE_KONG. */
  tile: Tile;
  /** The 4 tiles forming the resulting kong (for display). */
  tiles: Tile[];
}

interface KongSelectorProps {
  options: KongOption[];
  onSelect: (tile: Tile) => void;
  onCancel: () => void;
}

/**
 * Inline selector shown when a player holds multiple legal self-kong choices
 * (e.g. two concealed four-of-a-kinds, or a concealed kong plus an add-to-pung).
 */
export default function KongSelector({ options, onSelect, onCancel }: KongSelectorProps) {
  const firstChoice = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    firstChoice.current?.focus();
  }, []);

  return (
    <div className="roomy:space-y-1 roomy:px-2" data-testid="kong-selector">
      <div className="sr-only roomy:not-sr-only text-center">
        <p className="font-display text-[10px] md:text-xs text-highlight">
          Choose your Kong:
        </p>
        <p className="sr-only roomy:[@media(min-height:750px)]:not-sr-only font-sans text-[10px] text-muted-foreground mt-0.5 px-2">
          Declaring a Kong draws a replacement tile from the back of the wall.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-1 roomy:gap-2 [--tile-base-w:16px] roomy:[--tile-base-w:32px]">
        {options.map((option, index) => (
          <button
            ref={index === 0 ? firstChoice : undefined}
            key={`${option.kind}-${option.tile.id}`}
            type="button"
            aria-label={`Declare ${option.kind === 'concealed' ? 'concealed' : 'add-to-pung'} kong of ${option.tile.nameEnglish}`}
            className="flex flex-col roomy:flex-row items-center gap-0.5 roomy:gap-2 px-1 roomy:px-3 py-1 roomy:py-1.5 rounded border-2 border-border/40 hover:border-highlight/60 hover:bg-highlight/10 transition-colors min-h-[44px]"
            onClick={() => onSelect(option.tile)}
          >
            <div className="flex items-center gap-0.5">
              {option.tiles.slice(0, 4).map((tile, idx) => (
                <RetroTile key={`${tile.id}-${idx}`} tile={tile} size="sm" />
              ))}
            </div>
            <span className="font-sans text-[11px] font-medium text-highlight">
              {option.kind === 'concealed' ? 'Concealed' : 'Add to Pung'}
            </span>
          </button>
        ))}
        <button
          type="button"
          data-testid="kong-cancel-button"
          className="ds-btn min-h-[44px] border-border/50 bg-background/50 px-2 roomy:px-6 py-2 font-sans text-sm font-semibold text-muted-foreground backdrop-blur-xs hover:text-foreground"
          onClick={onCancel}
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
