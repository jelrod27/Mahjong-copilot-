'use client';

import { useMemo, useRef, useState } from 'react';
import { Camera, RotateCcw, Sparkles, Star, Trash2 } from 'lucide-react';
import MahjongTile from '@/components/MahjongTile';
import { WindTile, type TileId } from '@/models/Tile';
import {
  ALL_TILE_FACES,
  MAX_PHOTO_BASE64_LENGTH,
  PHOTO_TOO_LARGE,
  classifyManualMeld,
  materializeTiles,
  scoreManualHand,
  type ManualExposedMeld,
  type TileFaceOption,
} from '@/lib/handPhotoParser';
import type { PhotoScanResponse } from '@/app/api/score-photo/route';

const SAMPLE_HAND: TileId[] = [
  'dot_1', 'dot_2', 'dot_3',
  'dot_4', 'dot_5', 'dot_6',
  'dot_7', 'dot_8', 'dot_9',
  'dragon_red', 'dragon_red', 'dragon_red',
  'dot_5', 'dot_5',
];

const WINDS: Array<{ value: WindTile; label: string }> = [
  { value: WindTile.EAST, label: 'East' },
  { value: WindTile.SOUTH, label: 'South' },
  { value: WindTile.WEST, label: 'West' },
  { value: WindTile.NORTH, label: 'North' },
];

const GROUPS: Array<{ key: TileFaceOption['group']; label: string }> = [
  { key: 'bamboo', label: 'Bamboo' },
  { key: 'character', label: 'Characters' },
  { key: 'dot', label: 'Dots' },
  { key: 'honor', label: 'Winds & Dragons' },
  { key: 'bonus', label: 'Flowers & Seasons' },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read image file'));
    };
    reader.onerror = () => reject(new Error('Could not read image file'));
    reader.readAsDataURL(file);
  });
}

export default function PhotoHandScorer({ onBack }: { onBack: () => void }) {
  const [handTileIds, setHandTileIds] = useState<TileId[]>([]);
  const [exposedMelds, setExposedMelds] = useState<ManualExposedMeld[]>([]);
  const [bonusTileIds, setBonusTileIds] = useState<TileId[]>([]);
  const [winningTileIndex, setWinningTileIndex] = useState<number | null>(null);
  const [seatWind, setSeatWind] = useState<WindTile>(WindTile.EAST);
  const [prevailingWind, setPrevailingWind] = useState<WindTile>(WindTile.EAST);
  const [isSelfDrawn, setIsSelfDrawn] = useState(true);
  const [isConcealed, setIsConcealed] = useState(true);
  const [activeGroup, setActiveGroup] = useState<TileFaceOption['group']>('dot');

  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  // Incremented on any manual edit or new scan so stale scan responses never overwrite edits.
  const handVersionRef = useRef(0);

  const effectiveExposedMelds = useMemo(
    () => (isConcealed ? [] : exposedMelds),
    [isConcealed, exposedMelds],
  );
  const maxConcealedTiles = Math.max(2, 14 - effectiveExposedMelds.length * 3);
  const effectiveWinIdx =
    handTileIds.length === 0
      ? 0
      : winningTileIndex !== null && winningTileIndex < handTileIds.length
        ? winningTileIndex
        : handTileIds.length - 1;

  const result = useMemo(
    () =>
      scoreManualHand({
        handTileIds,
        bonusTileIds,
        exposedMelds: effectiveExposedMelds,
        winningTileIndex: effectiveWinIdx,
        seatWind,
        prevailingWind,
        isSelfDrawn,
        isConcealed,
      }),
    [
      handTileIds,
      bonusTileIds,
      effectiveExposedMelds,
      effectiveWinIdx,
      seatWind,
      prevailingWind,
      isSelfDrawn,
      isConcealed,
    ],
  );

  const renderedHandTiles = useMemo(() => materializeTiles(handTileIds), [handTileIds]);
  const renderedBonusTiles = useMemo(() => materializeTiles(bonusTileIds), [bonusTileIds]);

  const totalCopyCount = (id: TileId) => {
    let count = handTileIds.filter(t => t === id).length;
    for (const m of effectiveExposedMelds) {
      count += m.tileIds.filter(t => t === id).length;
    }
    return count;
  };

  const bumpHandVersion = () => {
    handVersionRef.current += 1;
  };

  const addTile = (face: TileFaceOption) => {
    bumpHandVersion();
    if (face.group === 'bonus') {
      if (bonusTileIds.includes(face.id)) return;
      setBonusTileIds(prev => [...prev, face.id]);
      return;
    }
    if (totalCopyCount(face.id) >= 4 || handTileIds.length >= maxConcealedTiles) return;
    setHandTileIds(prev => [...prev, face.id]);
  };

  const removeHandTileAt = (idx: number) => {
    bumpHandVersion();
    setHandTileIds(prev => prev.filter((_, i) => i !== idx));
    setWinningTileIndex(prev => {
      if (prev === null) return null;
      if (prev === idx) return null;
      return prev > idx ? prev - 1 : prev;
    });
  };

  const removeBonusTileAt = (idx: number) => {
    bumpHandVersion();
    setBonusTileIds(prev => prev.filter((_, i) => i !== idx));
  };

  const lastThreeKind = useMemo(
    () => (handTileIds.length >= 3 ? classifyManualMeld(handTileIds.slice(-3)) : null),
    [handTileIds],
  );

  const promoteLastThreeToExposedMeld = () => {
    if (!lastThreeKind || effectiveExposedMelds.length >= 4) return;
    bumpHandVersion();
    const meldTiles = handTileIds.slice(-3);
    setHandTileIds(prev => prev.slice(0, -3));
    setExposedMelds(prev => [...prev, { type: lastThreeKind, tileIds: meldTiles }]);
    setIsConcealed(false);
    setWinningTileIndex(null);
  };

  const removeExposedMeldAt = (idx: number) => {
    bumpHandVersion();
    const removed = exposedMelds[idx];
    setExposedMelds(prev => prev.filter((_, i) => i !== idx));
    if (removed) {
      setHandTileIds(prev => [...prev, ...removed.tileIds].slice(0, 14));
    }
  };

  const handlePhotoUpload = async (file: File) => {
    const requestVersion = ++handVersionRef.current;
    setScanning(true);
    setScanError(null);
    setScanNote(null);

    try {
      // Each group of up to three bytes becomes four base64 characters.
      if (Math.ceil(file.size / 3) * 4 > MAX_PHOTO_BASE64_LENGTH) {
        setScanError(PHOTO_TOO_LARGE);
        return;
      }
      const dataUrl = await fileToBase64(file);
      const mimeType = file.type || 'image/jpeg';
      const res = await fetch('/api/score-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: dataUrl, mimeType }),
      });

      if (handVersionRef.current !== requestVersion) return;

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setScanError(err.error ?? 'Could not scan photo right now.');
        return;
      }

      const data = (await res.json()) as PhotoScanResponse;
      if (handVersionRef.current !== requestVersion) return;

      if (data.handTileIds.length > 0 || data.bonusTileIds.length > 0) {
        setExposedMelds([]);
        setIsConcealed(true);
        setHandTileIds(data.handTileIds.slice(0, 14));
        setBonusTileIds(data.bonusTileIds);
        setWinningTileIndex(null);
      }
      setScanNote(data.notes);
    } catch {
      if (handVersionRef.current !== requestVersion) return;
      setScanError('Could not scan photo — you can still pick tiles below to score offline.');
    } finally {
      if (handVersionRef.current === requestVersion) {
        setScanning(false);
      }
    }
  };

  const visibleFaces = ALL_TILE_FACES.filter(f => f.group === activeGroup);

  return (
    <div className="min-h-screen flex flex-col pb-12" data-testid="photo-hand-scorer">
      {/* Header */}
      <div className="flex items-center p-4 border-b border-border/20 bg-elevated">
        <button type="button" onClick={onBack} className="mr-4 text-lg text-info font-sans">
          &#x2039; Back
        </button>
        <div className="flex-1">
          <p className="font-display text-xs text-highlight">PHOTO HAND SCORER</p>
          <p className="font-sans text-xs text-muted-foreground">
            Scan a physical Mahjong hand with Gemini vision, then score deterministically.
          </p>
        </div>
      </div>

      <div className="flex-1 space-y-5 p-4 md:p-6 max-w-3xl w-full mx-auto">
        {/* Upload / quick actions */}
        <div className="ds-card p-4 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
              capture="environment"
              aria-label="Upload Mahjong hand photo"
              className="hidden"
              onChange={e => {
                const file = e.target.files?.[0];
                if (file) void handlePhotoUpload(file);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              disabled={scanning}
              onClick={() => fileInputRef.current?.click()}
              className="ds-btn-accent inline-flex min-h-[40px] items-center gap-2 px-4 py-2 font-sans text-sm font-medium"
            >
              <Camera className="h-4 w-4" aria-hidden />
              {scanning ? 'Scanning tiles with Gemini…' : 'Scan hand photo'}
            </button>

            <button
              type="button"
              onClick={() => {
                bumpHandVersion();
                setScanning(false);
                setExposedMelds([]);
                setIsConcealed(true);
                setHandTileIds(SAMPLE_HAND);
                setBonusTileIds([]);
                setWinningTileIndex(null);
                setScanNote('Loaded sample Mixed One Suit + Red Dragon hand.');
                setScanError(null);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/40 bg-elevated px-3 py-2 font-sans text-xs text-foreground hover:border-info/50"
            >
              <Sparkles className="h-3.5 w-3.5 text-highlight" aria-hidden />
              Load sample hand
            </button>

            {(handTileIds.length > 0 || bonusTileIds.length > 0 || exposedMelds.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  bumpHandVersion();
                  setScanning(false);
                  setHandTileIds([]);
                  setExposedMelds([]);
                  setBonusTileIds([]);
                  setWinningTileIndex(null);
                  setScanNote(null);
                  setScanError(null);
                }}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/30 bg-surface px-3 py-2 font-sans text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden />
                Clear
              </button>
            )}
          </div>

          {scanNote && (
            <p className="font-sans text-xs text-info" data-testid="photo-scan-note">
              {scanNote}
            </p>
          )}
          {scanError && (
            <p className="font-sans text-xs text-accent" role="alert">
              {scanError}
            </p>
          )}
        </div>

        {/* Selected tiles tray */}
        <div className="ds-card p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-[10px] tracking-wider text-highlight">
              HAND TILES ({handTileIds.length}/{maxConcealedTiles})
            </p>
            <span className="font-sans text-xs text-muted-foreground">
              Tap a tile to remove it
            </span>
          </div>

          {renderedHandTiles.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border/40 bg-surface/40 p-4 text-center font-sans text-xs text-muted-foreground">
              Scan a photo above or tap tiles from the palette below to build a 14-tile hand.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5" data-testid="selected-hand-tiles">
              {renderedHandTiles.map((tile, idx) => {
                const isWinning = idx === effectiveWinIdx;
                return (
                  <button
                    key={`${tile.id}-${idx}`}
                    type="button"
                    onClick={() => removeHandTileAt(idx)}
                    title={`Remove ${tile.nameEnglish}`}
                    aria-label={`Remove ${tile.nameEnglish}`}
                    className={`group relative rounded focus:outline-none focus:ring-2 focus:ring-highlight ${
                      isWinning ? 'ring-2 ring-success' : ''
                    }`}
                  >
                    <MahjongTile tile={tile} width={44} height={60} />
                    {isWinning && (
                      <span
                        title="Winning tile"
                        className="absolute -left-1 -top-1 inline-flex rounded-full bg-success p-0.5 text-black"
                      >
                        <Star className="h-2.5 w-2.5 fill-current" aria-hidden />
                      </span>
                    )}
                    <span className="absolute -right-1 -top-1 hidden rounded-full bg-background/90 p-0.5 text-accent group-hover:inline-flex">
                      <Trash2 className="h-3 w-3" aria-hidden />
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Explicit winning tile selector */}
          {renderedHandTiles.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border/20">
              <label
                htmlFor="winning-tile-select"
                className="font-display text-[10px] tracking-wider text-success"
              >
                WINNING TILE
              </label>
              <select
                id="winning-tile-select"
                value={effectiveWinIdx}
                onChange={e => setWinningTileIndex(Number(e.target.value))}
                className="rounded-md border border-border/40 bg-elevated px-2 py-1 font-sans text-xs text-foreground focus:border-highlight focus:outline-none"
              >
                {renderedHandTiles.map((tile, idx) => (
                  <option key={`${tile.id}-${idx}`} value={idx}>
                    #{idx + 1}: {tile.nameEnglish}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Exposed melds section for open hands */}
          {!isConcealed && (
            <div className="pt-2 border-t border-border/20 space-y-2" data-testid="exposed-melds-editor">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-[10px] tracking-wider text-accent">
                  EXPOSED MELDS ({exposedMelds.length}/4)
                </p>
                <button
                  type="button"
                  disabled={!lastThreeKind || exposedMelds.length >= 4}
                  onClick={promoteLastThreeToExposedMeld}
                  className="rounded-md border border-accent/40 bg-accent/10 px-2.5 py-1 font-sans text-xs text-accent transition-colors hover:bg-accent/20 disabled:opacity-40"
                >
                  Mark last 3 tiles as exposed {lastThreeKind ?? 'meld'}
                </button>
              </div>
              {exposedMelds.length === 0 ? (
                <p className="font-sans text-xs text-muted-foreground">
                  Add a valid 3-tile Chow or Pung at the end of your tray, then click the button above to lock it as an exposed meld.
                </p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {exposedMelds.map((meld, idx) => {
                    const tiles = materializeTiles(meld.tileIds);
                    return (
                      <div
                        key={idx}
                        className="flex items-center gap-1 rounded-lg border border-accent/30 bg-surface/60 p-1.5"
                      >
                        <span className="font-display text-[9px] uppercase text-accent px-1">
                          {meld.type}
                        </span>
                        {tiles.map((t, ti) => (
                          <MahjongTile key={`${t.id}-${ti}`} tile={t} width={32} height={44} />
                        ))}
                        <button
                          type="button"
                          onClick={() => removeExposedMeldAt(idx)}
                          aria-label={`Return exposed ${meld.type} to concealed hand`}
                          className="ml-1 rounded p-1 text-muted-foreground hover:text-accent"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {renderedBonusTiles.length > 0 && (
            <div className="pt-2 border-t border-border/20">
              <p className="font-display text-[10px] tracking-wider text-info mb-2">
                FLOWERS & SEASONS ({bonusTileIds.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {renderedBonusTiles.map((tile, idx) => (
                  <button
                    key={`${tile.id}-${idx}`}
                    type="button"
                    onClick={() => removeBonusTileAt(idx)}
                    aria-label={`Remove ${tile.nameEnglish}`}
                  >
                    <MahjongTile tile={tile} width={40} height={54} />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Hand context controls */}
        <div className="ds-card p-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <p
              id="seat-wind-label"
              className="font-display text-[10px] tracking-wider text-muted-foreground mb-1.5"
            >
              SEAT WIND
            </p>
            <div role="group" aria-labelledby="seat-wind-label" className="flex gap-1.5">
              {WINDS.map(w => (
                <button
                  key={w.value}
                  type="button"
                  aria-pressed={seatWind === w.value}
                  onClick={() => setSeatWind(w.value)}
                  className={`flex-1 rounded-md border px-2 py-1.5 font-sans text-xs ${
                    seatWind === w.value
                      ? 'border-highlight bg-highlight/15 text-highlight'
                      : 'border-border/30 bg-elevated text-muted-foreground'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p
              id="prevailing-wind-label"
              className="font-display text-[10px] tracking-wider text-muted-foreground mb-1.5"
            >
              PREVAILING WIND
            </p>
            <div role="group" aria-labelledby="prevailing-wind-label" className="flex gap-1.5">
              {WINDS.map(w => (
                <button
                  key={w.value}
                  type="button"
                  aria-pressed={prevailingWind === w.value}
                  onClick={() => setPrevailingWind(w.value)}
                  className={`flex-1 rounded-md border px-2 py-1.5 font-sans text-xs ${
                    prevailingWind === w.value
                      ? 'border-info bg-info/15 text-info'
                      : 'border-border/30 bg-elevated text-muted-foreground'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 font-sans text-xs text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={isSelfDrawn}
              onChange={e => setIsSelfDrawn(e.target.checked)}
              className="rounded border-border"
            />
            Self-drawn win (自摸, +1 fan)
          </label>

          <label className="flex items-center gap-2 font-sans text-xs text-foreground cursor-pointer">
            <input
              type="checkbox"
              checked={isConcealed}
              onChange={e => setIsConcealed(e.target.checked)}
              className="rounded border-border"
            />
            Concealed hand (門清, +1 fan)
          </label>
        </div>

        {/* Deterministic Hong Kong Scoring Output */}
        <div className="ds-card p-4" data-testid="photo-score-result">
          <p className="font-display text-[10px] tracking-wider text-success mb-2">
            HONG KONG SCORING ENGINE
          </p>
          {result.isValidWin && result.scoring ? (
            <div className="space-y-2">
              <div className="space-y-1 rounded-lg border border-info/20 bg-info/5 p-3">
                {result.scoring.fans.map((fan, i) => (
                  <div key={i} className="flex justify-between font-sans text-sm">
                    <span className="text-foreground">{fan.name}</span>
                    <span className="text-info">+{fan.fan} fan</span>
                  </div>
                ))}
                <div className="my-1 border-t border-border/40" />
                <div className="flex justify-between font-sans text-sm font-semibold">
                  <span className="text-highlight">Total fan</span>
                  <span className="text-highlight">{result.scoring.totalFan} fan</span>
                </div>
                <div className="flex justify-between font-sans text-base font-bold">
                  <span className="text-success">Points</span>
                  <span className="text-success">{result.scoring.totalPoints} pts</span>
                </div>
                {result.scoring.handName && (
                  <p className="pt-1 text-center font-display text-xs text-accent">
                    {result.scoring.handName}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <p className="font-sans text-xs text-muted-foreground">
              {result.error}
            </p>
          )}
        </div>

        {/* Manual Tile Palette */}
        <div className="ds-card p-4 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {GROUPS.map(g => (
              <button
                key={g.key}
                type="button"
                aria-pressed={activeGroup === g.key}
                onClick={() => setActiveGroup(g.key)}
                className={`rounded-full border px-3 py-1 font-sans text-xs ${
                  activeGroup === g.key
                    ? 'border-highlight bg-highlight/15 text-highlight'
                    : 'border-border/30 bg-elevated text-muted-foreground'
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {visibleFaces.map(face => {
              const count =
                face.group === 'bonus'
                  ? bonusTileIds.filter(id => id === face.id).length
                  : totalCopyCount(face.id);
              const disabled =
                face.group === 'bonus'
                  ? count >= 1
                  : count >= 4 || handTileIds.length >= maxConcealedTiles;
              return (
                <button
                  key={face.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => addTile(face)}
                  aria-label={`Add ${face.nameEnglish}`}
                  className="rounded transition-transform hover:-translate-y-0.5 disabled:opacity-40"
                >
                  <MahjongTile tile={face.sampleTile} width={44} height={60} />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
