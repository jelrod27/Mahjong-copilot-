'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useBrowserValue } from '@/hooks/useBrowserValue';
import { getDailyState } from '@/lib/dailyHand';
import { PARLOUR_FLOORS, getParlourProgress } from '@/lib/parlour';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  setTilePalette,
  setTableFelt,
  setNpcRoster,
  setNpcRosterMode,
} from '@/store/actions/settingsActions';
import {
  DEFAULT_TILE_PALETTE,
  DEFAULT_TABLE_FELT,
  DEFAULT_ROSTER,
  TILE_PALETTES,
  TABLE_FELTS,
  ROSTERS,
  TilePaletteId,
  TableFeltId,
  RosterId,
  isPaletteUnlocked,
  TilePalette,
} from '@/lib/cosmetics';
import { AppConstants } from '@/constants/appConstants';
import { isNpcRosterMode, type NpcRosterMode } from '@/lib/rosterRotation';
import RetroTile from '@/components/game/RetroTile';
import CharacterPortrait from '@/components/npc/CharacterPortrait';
import { NPCS, NpcId } from '@/content/npcs';
import { TileSuit, TileType } from '@/models/Tile';
import { PageHeader } from '@/components/ui/page-header';

interface StoredCosmetics {
  tilePalette: TilePaletteId;
  tableFelt: TableFeltId;
  npcRoster: RosterId;
  npcRosterMode: NpcRosterMode;
}

const DEFAULT_COSMETICS: StoredCosmetics = {
  tilePalette: DEFAULT_TILE_PALETTE,
  tableFelt: DEFAULT_TABLE_FELT,
  npcRoster: DEFAULT_ROSTER,
  npcRosterMode: 'auto',
};

function readStoredCosmetics(): StoredCosmetics {
  try {
    const paletteRaw = localStorage.getItem(AppConstants.TILE_PALETTE_KEY);
    const feltRaw = localStorage.getItem(AppConstants.TABLE_FELT_KEY);
    const rosterRaw = localStorage.getItem(AppConstants.NPC_ROSTER_KEY);
    const modeRaw = localStorage.getItem(AppConstants.NPC_ROSTER_MODE_KEY);
    return {
      tilePalette:
        paletteRaw && Object.hasOwn(TILE_PALETTES, paletteRaw)
          ? (paletteRaw as TilePaletteId)
          : DEFAULT_TILE_PALETTE,
      tableFelt:
        feltRaw && Object.hasOwn(TABLE_FELTS, feltRaw)
          ? (feltRaw as TableFeltId)
          : DEFAULT_TABLE_FELT,
      npcRoster:
        rosterRaw && Object.hasOwn(ROSTERS, rosterRaw)
          ? (rosterRaw as RosterId)
          : DEFAULT_ROSTER,
      npcRosterMode: isNpcRosterMode(modeRaw) ? modeRaw : 'auto',
    };
  } catch {
    return { ...DEFAULT_COSMETICS };
  }
}

/* ─────────────────────────────────────────
   Sample tiles for palette previews — three
   tiles per preview cover dot/bamboo/dragon.
   ───────────────────────────────────────── */
const PREVIEW_TILES = [
  { id: 'preview-dot', suit: TileSuit.DOT, type: TileType.SUIT, number: 5, nameEnglish: '5 Dot', nameChinese: '', nameJapanese: '', assetPath: '' },
  { id: 'preview-bam', suit: TileSuit.BAMBOO, type: TileType.SUIT, number: 3, nameEnglish: '3 Bamboo', nameChinese: '', nameJapanese: '', assetPath: '' },
  { id: 'preview-char', suit: TileSuit.CHARACTER, type: TileType.SUIT, number: 7, nameEnglish: '7 Character', nameChinese: '', nameJapanese: '', assetPath: '' },
];

const emptyCollection = { bestStreak: 0, highestCleared: 0 };
const seasonal = Object.values(TILE_PALETTES).filter(p => p.unlock);
const standard = Object.values(TILE_PALETTES).filter(p => !p.unlock);

function readCollection() {
  return {
    bestStreak: getDailyState().bestStreak,
    highestCleared: getParlourProgress().highestCleared,
  };
}

export default function CosmeticsPage() {
  const dispatch = useAppDispatch();
  // Read persisted localStorage cosmetics synchronously on first client paint
  // so ACTIVE badges never lag behind async SettingsInitializer hydration (F2).
  const stored = useBrowserValue(readStoredCosmetics, DEFAULT_COSMETICS);
  // The server and the hydration pass must agree even if Redux has already loaded.
  const settings = useAppSelector(s => s.settings);
  const ready = stored !== DEFAULT_COSMETICS;
  const { tilePalette: reduxPalette, tableFelt: reduxFelt, npcRoster: reduxRoster, npcRosterMode: reduxRosterMode } =
    ready ? settings : DEFAULT_COSMETICS;

  const [pickedPalette, setPickedPalette] = useState<TilePaletteId | null>(null);
  const [pickedFelt, setPickedFelt] = useState<TableFeltId | null>(null);
  const [pickedRoster, setPickedRoster] = useState<RosterId | null>(null);
  const [pickedRosterMode, setPickedRosterMode] = useState<NpcRosterMode | null>(null);

  const tilePalette = pickedPalette ?? (reduxPalette !== DEFAULT_TILE_PALETTE ? reduxPalette : stored.tilePalette);
  const tableFelt = pickedFelt ?? (reduxFelt !== DEFAULT_TABLE_FELT ? reduxFelt : stored.tableFelt);
  const npcRoster = pickedRoster ?? (reduxRoster !== DEFAULT_ROSTER ? reduxRoster : stored.npcRoster);
  const npcRosterMode = pickedRosterMode ?? (reduxRosterMode !== 'auto' ? reduxRosterMode : stored.npcRosterMode);

  const onPickPalette = (id: TilePaletteId) => {
    setPickedPalette(id);
    void dispatch(setTilePalette(id));
  };
  const onPickFelt = (id: TableFeltId) => {
    setPickedFelt(id);
    void dispatch(setTableFelt(id));
  };
  const onPickRoster = (id: RosterId) => {
    setPickedRoster(id);
    setPickedRosterMode('fixed');
    void dispatch(setNpcRoster(id));
  };
  const onPickAutoRotate = () => {
    setPickedRosterMode('auto');
    void dispatch(setNpcRosterMode('auto'));
  };
  const progress = useBrowserValue(readCollection, emptyCollection);
  const collected = seasonal.filter(p => isPaletteUnlocked(p, progress)).length;

  function paletteCard(palette: TilePalette) {
    const { id, label, unlock } = palette;
    const unlocked = isPaletteUnlocked(palette, progress);
    let description = palette.description;
    if (unlock && !unlocked) {
      description = unlock.milestone === 'highestCleared'
        ? `Clear floor ${unlock.target} of the Jade Parlour.`
        : unlock.target === 1
          ? 'Finish your first Daily Hand.'
          : `Play the Daily Hand ${unlock.target} days in a row.`;
    }

    return (
      <CosmeticCard
        key={id}
        label={label}
        description={description}
        active={id === tilePalette}
        locked={!unlocked}
        onClick={() => onPickPalette(id)}
        testId={`palette-card-${id}`}
      >
        <div className="flex items-center justify-center gap-1 py-3 rounded bg-background" aria-hidden>
          {PREVIEW_TILES.map(tile => (
            <RetroTile key={tile.id} tile={tile} size="sm" paletteOverride={palette} />
          ))}
        </div>
      </CosmeticCard>
    );
  }

  return (
    <div className="min-h-screen pb-12">
      <PageHeader
        eyebrow="COSMETICS"
        title="Mahjong table and tile styles"
        description="Pick a tile palette, table felt, and opponent roster. All free, all stored locally."
      />

      <section id="seasons" className="px-4 pt-6">
        <h2 className="font-display text-xs text-highlight tracking-wider">
          FOUR SEASONS · {collected}/{seasonal.length} collected
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">
          Collect all four sets year-round. You keep them even if you miss a day.
        </p>
        <div className="my-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          <Link href="/play/game?daily=1" className="text-info underline underline-offset-4">
            Daily Hand · best streak {progress.bestStreak}
          </Link>
          <Link href="/parlour" className="text-info underline underline-offset-4">
            Jade Parlour · {progress.highestCleared}/{PARLOUR_FLOORS.length} floors
          </Link>
        </div>
        <div className="grid grid-cols-1 min-[360px]:grid-cols-2 xl:grid-cols-4 gap-3">
          {seasonal.map(paletteCard)}
        </div>
      </section>

      <section className="px-4 pt-8">
        <h2 className="font-display text-xs text-highlight tracking-wider mb-3">TILE PALETTE</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {standard.map(paletteCard)}
        </div>
      </section>

      <section className="px-4 pt-6">
        <h2 className="font-display text-xs text-highlight tracking-wider mb-3">OPPONENT ROSTER</h2>
        <div className="grid grid-cols-1 gap-3">
          <CosmeticCard
            label="Auto rotate"
            description="Alternate Original Crew and Night Shift each new match."
            active={npcRosterMode === 'auto'}
            onClick={() => onPickAutoRotate()}
            testId="roster-card-auto"
          >
            <div className="flex items-center justify-center gap-2 py-2">
              <RosterPreviewMember id="mei" />
              <span className="font-display text-[10px] text-muted-foreground" aria-hidden>↔</span>
              <RosterPreviewMember id="riko" />
            </div>
          </CosmeticCard>
          {Object.values(ROSTERS).map(roster => (
            <CosmeticCard
              key={roster.id}
              label={roster.label}
              description={roster.description}
              active={npcRosterMode === 'fixed' && roster.id === npcRoster}
              onClick={() => onPickRoster(roster.id)}
              testId={`roster-card-${roster.id}`}
            >
              <div className="flex items-center justify-center gap-3 py-2">
                <RosterPreviewMember id={roster.seats.left as NpcId} />
                <RosterPreviewMember id={roster.seats.top as NpcId} />
                <RosterPreviewMember id={roster.seats.right as NpcId} />
              </div>
            </CosmeticCard>
          ))}
        </div>
      </section>

      <section className="px-4 pt-8">
        <h2 className="font-display text-xs text-highlight tracking-wider mb-3">TABLE FELT</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {Object.values(TABLE_FELTS).map(felt => (
            <CosmeticCard
              key={felt.id}
              label={felt.label}
              description={felt.description}
              active={felt.id === tableFelt}
              onClick={() => onPickFelt(felt.id)}
              testId={`felt-card-${felt.id}`}
            >
              <div
                className={`game-table-felt ${felt.className} h-20 w-full rounded-md overflow-hidden`}
                aria-hidden
              />
            </CosmeticCard>
          ))}
        </div>
      </section>
    </div>
  );
}

function CosmeticCard({
  label,
  description,
  active,
  locked = false,
  onClick,
  testId,
  children,
}: {
  label: string;
  description: string;
  active: boolean;
  locked?: boolean;
  onClick: () => void;
  testId: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={locked}
      onClick={onClick}
      data-testid={testId}
      aria-pressed={active}
      className={`flex flex-col items-stretch text-left ds-card p-3 sm:p-4 transition-all ${
        active
          ? 'border-info bg-info/10 shadow-[0_0_18px_rgba(69,183,209,0.35)]'
          : 'enabled:hover:border-info/50 disabled:cursor-not-allowed'
      }`}
    >
      <div className="mb-3">{children}</div>
      <div className="flex flex-wrap items-center justify-between gap-x-2">
        <p className="font-sans text-base text-foreground">{label}</p>
        {locked && <span className="text-xs text-muted-foreground">Locked</span>}
        {active && (
          <span className="rounded bg-info/20 px-2 py-0.5 font-display text-[8px] text-info">
            ACTIVE
          </span>
        )}
      </div>
      <p className="text-sm font-sans text-muted-foreground mt-0.5">{description}</p>
    </button>
  );
}

function RosterPreviewMember({ id }: { id: NpcId }) {
  const npc = NPCS[id];
  return (
    <div className="flex flex-col items-center">
      <CharacterPortrait character={id} emotion="idle" size="sm" showAura={false} />
      <span className="font-display text-[9px] text-foreground mt-1">{npc.name}</span>
    </div>
  );
}
