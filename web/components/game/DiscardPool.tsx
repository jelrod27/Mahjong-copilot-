'use client';

import { memo, useRef, useEffect, useLayoutEffect, useState } from 'react';
import { Tile } from '@/models/Tile';
import type { Player } from '@/models/GameState';
import ExposedMelds from './ExposedMelds';
import RetroTile from './RetroTile';
import styles from './DiscardPool.module.css';

interface DiscardPoolProps {
  discards: Tile[];
  lastDiscardedTile?: Tile;
  /** Strong highlight on the most recent discard (e.g. during your claim window). */
  claimHighlight?: boolean;
  /** Per-player discard mapping: playerId → tiles discarded (in order) */
  playerDiscards?: Record<string, Tile[]>;
  /** Player names keyed by ID for labeling sections */
  playerNames?: Record<string, string>;
  /** Seats whose melds need space on the table, separate from their discards. */
  players?: Pick<Player, 'id' | 'name' | 'melds'>[];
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

    if (arrivals.size) setNewTileIds(arrivals);
    if (departed.length) setGhostTiles(departed);

    prevIdsRef.current = currentIds;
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

  // A fresh room snapshot can contain the same tiles. Tie each timeout to
  // the animation, so polling cannot cancel its cleanup.
  useEffect(() => {
    if (!newTileIds.size) return;
    const timer = setTimeout(() => setNewTileIds(new Set()), 300);
    return () => clearTimeout(timer);
  }, [newTileIds]);

  useEffect(() => {
    if (!ghostTiles.length) return;
    const timer = setTimeout(() => setGhostTiles([]), 250);
    return () => clearTimeout(timer);
  }, [ghostTiles]);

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
    // Highlight without changing the row's wrapping or the tile's hit box.
    className = 'relative z-10 flex items-center justify-center rounded-md ring-4 ring-highlight/80 animate-pulse-gold';
  } else if (isNew) {
    className = 'flex items-center justify-center animate-tile-arrive';
  } else if (isGhost) {
    className = 'flex items-center justify-center animate-tile-depart pointer-events-none';
  }

  return (
    <div className={className} data-latest={isLast || undefined} data-flight-tile={isGhost ? undefined : tile.id}>
      <RetroTile tile={tile} size="sm" isLastDiscarded={isLast} />
    </div>
  );
}

function DiscardPool({
  discards, lastDiscardedTile, claimHighlight,
  playerDiscards, playerNames, players,
}: DiscardPoolProps) {
  const { newTileIds, ghostTiles } = useDiscardAnimation(discards, playerDiscards);

  const pool = useRef<HTMLDivElement>(null);
  // A robbable Kong opens a claim without adding a discard.
  const latestId = claimHighlight ? lastDiscardedTile?.id : discards.at(-1)?.id;

  // Only move the pool, never the page or the player's rack. A rotation or
  // change in available action space can push the latest tile out of view.
  useLayoutEffect(() => {
    const pane = pool.current?.closest<HTMLElement>('[data-discard-scroller]');
    const latest = pool.current?.querySelector('[data-latest]');
    if (!pane || !latest) return;
    const owner = latest.closest('[role="group"]')?.querySelector<HTMLElement>(`.${styles.owner}`);
    const reveal = () => {
      if (!pane.clientHeight) return;
      const bounds = pane.getBoundingClientRect();
      const tile = latest.getBoundingClientRect();
      const inset = Math.max(0, Math.min(4, (bounds.height - tile.height) / 2));
      if (tile.bottom > bounds.bottom - inset) {
        pane.scrollTop += tile.bottom - bounds.bottom + inset;
      } else {
        // Leave room for the sticky owner line when scrolling back up.
        const clearance = owner && getComputedStyle(owner).position === 'sticky' ? owner.offsetHeight + inset : inset;
        const top = bounds.top + Math.min(clearance, bounds.height - tile.height - inset);
        if (tile.top < top) pane.scrollTop -= top - tile.top;
      }
    };
    reveal();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(reveal);
    observer.observe(pane);
    return () => observer.disconnect();
  }, [latestId]);

  const renderTiles = (tiles: Tile[], ghosts: GhostTileEntry[]) => (
    <>
      {tiles.map(tile => (
        <TileWrapper
          key={tile.id}
          tile={tile}
          isLast={tile.id === latestId}
          claimHighlight={claimHighlight ?? false}
          isNew={newTileIds.has(tile.id)}
          isGhost={false}
        />
      ))}
      {ghosts.map(entry => (
        <TileWrapper
          key={`ghost-${entry.tile.id}`}
          tile={entry.tile}
          isLast={false}
          claimHighlight={false}
          isNew={false}
          isGhost={true}
        />
      ))}
    </>
  );

  const ghostOwners = new Set(ghostTiles.map(g => g.playerId));
  const playerIds = playerDiscards && playerNames
    ? Object.keys(playerDiscards).filter(id => playerDiscards[id].length || ghostOwners.has(id))
    : [];
  const melds = players?.filter(player => player.melds.length);

  return (
    <div ref={pool} className={`ds-panel ${styles.pool}`}>
      {playerIds.length && playerDiscards && playerNames ? (
        <div className={styles.groups}>
          {playerIds.map(id => {
            const name = playerNames[id] ?? id;
            return (
              <div key={id} role="group" aria-label={`${name} discards`}>
                <div className={styles.owner}>{name}</div>
                <div className={styles.tiles}>
                  {renderTiles(playerDiscards[id], ghostTiles.filter(entry => entry.playerId === id))}
                </div>
              </div>
            );
          })}
        </div>
      ) : discards.length || ghostTiles.length ? (
        <div className={styles.tiles}>{renderTiles(discards, ghostTiles)}</div>
      ) : (
        <div className={`${styles.empty} flex items-center justify-center h-12 roomy:h-[120px] text-muted-foreground font-sans text-sm`}>
          No discards yet
        </div>
      )}
      {claimHighlight && lastDiscardedTile && (
        <p className="sr-only">Latest discard — use the action bar to call or pass.</p>
      )}
      {melds?.map(player => (
        <div key={player.id} className={styles.melds} role="group" aria-label={`${player.name} melds`}>
          <div className={styles.owner}>{player.name} · Melds</div>
          <ExposedMelds melds={player.melds} size="sm" anchorId={player.id} />
        </div>
      ))}
    </div>
  );
}

export default memo(DiscardPool);
