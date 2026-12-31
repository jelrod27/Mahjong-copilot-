'use client';

import { memo, useRef, useLayoutEffect, useState, type KeyboardEvent } from 'react';
import { Tile } from '@/models/Tile';
import RetroTile from './RetroTile';
import type { TileHeatOverlay } from '@/engine/shantenHeat';

interface PlayerHandProps {
  tiles: Tile[];
  arrowNavigation?: boolean;
  lowerRiskIds?: ReadonlySet<string>;
  selectedTileId?: string;
  suggestedTileId?: string;
  onTileSelect: (tile: Tile) => void;
  lastDrawnTileId?: string;
  disabled?: boolean;
  tileClassifications?: Map<string, 'green' | 'orange' | 'red'>;
  heatOverlays?: Map<string, TileHeatOverlay>;
}

function PlayerHand({
  tiles, selectedTileId, suggestedTileId, onTileSelect, lastDrawnTileId,
  disabled = false, tileClassifications, heatOverlays, arrowNavigation, lowerRiskIds,
}: PlayerHandProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prevRects = useRef<Map<string, DOMRect>>(new Map());
  const orderSig = tiles.map(t => t.id).join('|');

  // Track the physical tile through a sort. Moving focus never selects it.
  const [focusedId, setFocusedId] = useState<string>();
  const tabStop = tiles.some(tile => tile.id === focusedId) ? focusedId : tiles[0]?.id;

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || disabled) return;
    const buttons = Array.from(event.currentTarget.querySelectorAll('button'));
    const index = buttons.findIndex(button => button === event.target);
    if (index < 0) return;
    let next: number;
    switch (event.key) {
      case 'Home': next = 0; break;
      case 'End': next = buttons.length - 1; break;
      case 'ArrowLeft': next = (index + buttons.length - 1) % buttons.length; break;
      case 'ArrowRight': next = (index + 1) % buttons.length; break;
      default: return;
    }
    event.preventDefault();
    event.stopPropagation();
    buttons[next].focus();
  }

  // FLIP: when tiles reorder (manual sort) or a gap closes after a discard,
  // slide each tile from its previous position instead of teleporting.
  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const els = Array.from(container.querySelectorAll<HTMLElement>('[data-flight-tile]'));
    const newRects = new Map<string, DOMRect>();
    for (const el of els) {
      const id = el.dataset.flightTile;
      if (id) newRects.set(id, el.getBoundingClientRect());
    }

    const reduce = typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) {
      for (const el of els) {
        const id = el.dataset.flightTile;
        if (!id) continue;
        const prev = prevRects.current.get(id);
        const next = newRects.get(id);
        if (prev && next && Math.abs(prev.left - next.left) > 2) {
          el.classList.remove('hand-flip-tile');
          el.style.transform = `translateX(${prev.left - next.left}px)`;
          void el.offsetWidth; // force reflow so the transition animates
          el.classList.add('hand-flip-tile');
          el.style.transform = '';
        }
      }
    }
    prevRects.current = newRects;
  }, [orderSig]);

  return (
    <div
      ref={containerRef}
      role={arrowNavigation ? 'group' : undefined}
      aria-label={arrowNavigation ? 'Your hand. Use left and right arrows to move, Space to select and Tab to reach Discard.' : undefined}
      onKeyDown={arrowNavigation ? navigate : undefined}
      className="game-hand-row flex flex-wrap min-[700px]:flex-nowrap items-end justify-center gap-px gap-y-1 px-1 min-[700px]:min-w-min min-[700px]:gap-0.5"
    >
      {tiles.map((tile) => {
        const lowerRisk = lowerRiskIds?.has(tile.id);
        const isLastDrawn = tile.id === lastDrawnTileId;
        const tutorColor = tileClassifications?.get(tile.id);
        const tutorLabel = tutorColor === 'green' ? 'GOOD' : tutorColor === 'orange' ? 'OK' : tutorColor === 'red' ? 'KEEP' : null;
        const heatOverlay = heatOverlays?.get(tile.id);
        return (
          <div
            key={tile.id}
            className={`shrink-0 ${isLastDrawn ? 'ml-1 min-[700px]:ml-3' : ''}`}
            data-testid="human-hand-tile"
            data-flight-tile={tile.id}
            onFocus={arrowNavigation ? () => setFocusedId(tile.id) : undefined}
          >
            <RetroTile
              tile={tile}
              size="lg"
              tabIndex={arrowNavigation ? (tile.id === tabStop ? 0 : -1) : undefined}
              lowerRisk={lowerRisk}
              isSelected={tile.id === selectedTileId}
              isSuggested={tile.id === suggestedTileId}
              isNewlyDrawn={isLastDrawn}
              onClick={() => onTileSelect(tile)}
              disabled={disabled}
              tutorColor={tutorColor}
              tutorLabel={tutorLabel ?? undefined}
              heatOverlay={heatOverlay}
            />
            {!!lowerRiskIds?.size && (
              <div aria-hidden="true" className="mt-0.5 text-center text-[10px] leading-3 font-medium text-info">
                {lowerRisk ? 'Low' : ' '}
              </div>
            )}
            {/* KEEP is the majority state — printing it under every tile put a
                wall of identical words across the hand and buried the two
                labels worth reading. The tile's colour strip still carries
                KEEP, and the tile's own aria-label carries all three.
                The row is items-end, so the slot renders even when it has no
                word: a non-breaking space holds exactly one line box open and
                keeps every tile on the same baseline. */}
            {tutorLabel && (
              <div
                className="mt-0.5 text-center font-sans text-[10px] leading-3 text-muted-foreground lowercase first-letter:uppercase"
                aria-hidden="true"
              >
                {tutorLabel === 'KEEP' ? ' ' : tutorLabel}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default memo(PlayerHand);
