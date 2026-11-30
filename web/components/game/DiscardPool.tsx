'use client';

import { memo, useRef, useEffect, useState } from 'react';
import { Tile } from '@/models/Tile';
import RetroTile from './RetroTile';

interface DiscardPoolProps {
  discards: Tile[];
  lastDiscardedTile?: Tile;
  /** Strong highlight on the most recent discard (e.g. during your claim window). */
  claimHighlight?: boolean;
  /** Per-player discard mapping: playerId → tiles discarded (in order) */
  playerDiscards?: Record<string, Tile[]>;
  /** Player names keyed by ID for labeling sections */
  playerNames?: Record<string, string>;
}

interface GhostTileEntry {
  tile: Tile;
  playerId?: string;
}

/** Track which tiles are new arrivals (for entry animation) and which just left (for exit ghost). */
function useDiscardAnimation(
  discards: Tile[],
  playerDiscards?: Record<string, Tile[]>,
) {
  const prevIdsRef = useRef<Set<string>>(new Set());
  const prevOwnerRef = useRef<Map<string, string>>(new Map());
  const [newTileIds, setNewTileIds] = useState<Set<string>>(new Set());
  const [ghostTiles, setGhostTiles] = useState<GhostTileEntry[]>([]);
  const prevDiscardRef = useRef<Tile[]>([]);

  useEffect(() => {
    const prevIds = prevIdsRef.current;
    const currentIds = new Set(discards.map(t => t.id));

    // Detect new arrivals
    const arrivals = new Set<string>();
    discards.forEach(t => {
      if (!prevIds.has(t.id)) arrivals.add(t.id);
    });

    // Detect departures (claimed tiles) with their previous discarder seat
    const departed: GhostTileEntry[] = [];
    prevDiscardRef.current.forEach(t => {
      if (!currentIds.has(t.id)) {
        departed.push({ tile: t, playerId: prevOwnerRef.current.get(t.id) });
      }
    });

    if (arrivals.size > 0) {
      setNewTileIds(arrivals);
      const timer = setTimeout(() => setNewTileIds(new Set()), 300);
      return () => clearTimeout(timer);
    }

    if (departed.length > 0) {
      setGhostTiles(departed);
      const timer = setTimeout(() => setGhostTiles([]), 250);
      return () => clearTimeout(timer);
    }

    prevIdsRef.current = currentIds;
    prevDiscardRef.current = discards;
  }, [discards]);

  // Update refs after state settles
  useEffect(() => {
    prevIdsRef.current = new Set(discards.map(t => t.id));
    prevDiscardRef.current = discards;
    const owners = new Map<string, string>();
    if (playerDiscards) {
      for (const [playerId, tiles] of Object.entries(playerDiscards)) {
        for (const tile of tiles) {
          owners.set(tile.id, playerId);
        }
      }
    }
    prevOwnerRef.current = owners;
  }, [discards, playerDiscards]);

  return { newTileIds, ghostTiles };
}

function TileWrapper({
  tile, isLast, claimHighlight, isNew, isGhost,
}: {
  tile: Tile; isLast: boolean; claimHighlight: boolean; isNew: boolean; isGhost: boolean;
}) {
  const spotlight = claimHighlight && isLast;

  let className = 'flex items-center justify-center';
  if (spotlight) {
    className = 'relative z-10 flex scale-105 items-center justify-center rounded-md p-0.5 ring-2 ring-highlight/70 ring-offset-1 ring-offset-background shadow-ds-md animate-pulse-gold';
  } else if (isNew) {
    className = 'flex items-center justify-center animate-tile-arrive';
  } else if (isGhost) {
    className = 'flex items-center justify-center animate-tile-depart pointer-events-none';
  }

  return (
    <div className={className} data-flight-tile={isGhost ? undefined : tile.id}>
      <RetroTile tile={tile} size="sm" isLastDiscarded={isLast} />
    </div>
  );
}

function DiscardPool({
  discards, lastDiscardedTile, claimHighlight,
  playerDiscards, playerNames,
}: DiscardPoolProps) {
  const { newTileIds, ghostTiles } = useDiscardAnimation(discards, playerDiscards);

  // If per-player discards are provided, show sectioned view
  if (playerDiscards && playerNames) {
    const ghostOwners = new Set(ghostTiles.map(g => g.playerId).filter(Boolean));
    const playerIds = Object.keys(playerDiscards).filter(
      id => playerDiscards[id].length > 0 || ghostOwners.has(id),
    );
    if (playerIds.length > 0) {
      return (
        <div className="ds-panel p-1 md:p-2 space-y-1 md:grid md:grid-cols-2 md:gap-x-4 md:gap-y-1.5 md:space-y-0">
          {playerIds.map(playerId => (
            <div key={playerId}>
              <div className="font-sans text-[9px] text-muted-foreground mb-0.5">
                {playerNames[playerId] ?? playerId}
              </div>
              <div className="flex flex-wrap gap-px">
                {playerDiscards[playerId].map(tile => (
                  <TileWrapper
                    key={tile.id}
                    tile={tile}
                    isLast={tile.id === lastDiscardedTile?.id}
                    claimHighlight={claimHighlight ?? false}
                    isNew={newTileIds.has(tile.id)}
                    isGhost={false}
                  />
                ))}
                {/* Ghost tiles for departure animation — scoped to the player who discarded them */}
                {ghostTiles
                  .filter(entry => entry.playerId === playerId)
                  .map(entry => (
                    <TileWrapper
                      key={`ghost-${entry.tile.id}`}
                      tile={entry.tile}
                      isLast={false}
                      claimHighlight={false}
                      isNew={false}
                      isGhost={true}
                    />
                  ))}
              </div>
            </div>
          ))}
          {claimHighlight && lastDiscardedTile && (
            <p className="mt-1.5 text-center font-sans text-[10px] font-medium text-highlight md:col-span-2">
              Latest discard — use the action bar to call or pass.
            </p>
          )}
        </div>
      );
    }
  }

  // Fallback: single grid view
  return (
    <div className="ds-panel p-1 md:p-2">
      <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-px min-h-[80px] md:min-h-[120px]">
        {discards.map((tile) => (
          <TileWrapper
            key={tile.id}
            tile={tile}
            isLast={tile.id === lastDiscardedTile?.id}
            claimHighlight={claimHighlight ?? false}
            isNew={newTileIds.has(tile.id)}
            isGhost={false}
          />
        ))}
        {ghostTiles.map(entry => (
          <TileWrapper
            key={`ghost-${entry.tile.id}`}
            tile={entry.tile}
            isLast={false}
            claimHighlight={false}
            isNew={false}
            isGhost={true}
          />
        ))}
      </div>
      {discards.length === 0 && (
        <div className="flex items-center justify-center h-[80px] md:h-[120px] text-muted-foreground font-sans text-xs md:text-sm">
          No discards yet
        </div>
      )}
      {claimHighlight && lastDiscardedTile && (
        <p className="mt-1.5 text-center font-sans text-[10px] font-medium text-highlight md:mt-2 md:text-xs">
          Latest discard — use the action bar to call or pass.
        </p>
      )}
    </div>
  );
}

export default memo(DiscardPool);
