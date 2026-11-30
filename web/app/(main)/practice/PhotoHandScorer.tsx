'use client';

import { useMemo, useRef, useState } from 'react';
import { Camera, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import MahjongTile from '@/components/MahjongTile';
import { WindTile, type TileId } from '@/models/Tile';
import {
  ALL_TILE_FACES,
  materializeTiles,
  scoreManualHand,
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
  const [bonusTileIds, setBonusTileIds] = useState<TileId[]>([]);
  const [seatWind, setSeatWind] = useState<WindTile>(WindTile.EAST);
  const [prevailingWind, setPrevailingWind] = useState<WindTile>(WindTile.EAST);
  const [isSelfDrawn, setIsSelfDrawn] = useState(true);
  const [isConcealed, setIsConcealed] = useState(true);
  const [activeGroup, setActiveGroup] = useState<TileFaceOption['group']>('dot');

  const [scanning, setScanning] = useState(false);
  const [scanNote, setScanNote] = useState<string | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const result = useMemo(
    () =>
      scoreManualHand({
        handTileIds,
        bonusTileIds,
        seatWind,
        prevailingWind,
        isSelfDrawn,
        isConcealed,
      }),
    [handTileIds, bonusTileIds, seatWind, prevailingWind, isSelfDrawn, isConcealed],
  );

  const renderedHandTiles = useMemo(() => materializeTiles(handTileIds), [handTileIds]);
  const renderedBonusTiles = useMemo(() => materializeTiles(bonusTileIds), [bonusTileIds]);

  const addTile = (face: TileFaceOption) => {
    if (face.group === 'bonus') {
      if (bonusTileIds.includes(face.id)) return;
      setBonusTileIds(prev => [...prev, face.id]);
      return;
    }
    const existingCount = handTileIds.filter(id => id === face.id).length;
    if (existingCount >= 4 || handTileIds.length >= 14) return;
    setHandTileIds(prev => [...prev, face.id]);
  };

  const removeHandTileAt = (idx: number) => {
    setHandTileIds(prev => prev.filter((_, i) => i !== idx));
  };

  const removeBonusTileAt = (idx: number) => {
    setBonusTileIds(prev => prev.filter((_, i) => i !== idx));
  };

  const handlePhotoUpload = async (file: File) => {
    setScanning(true);
    setScanError(null);
    setScanNote(null);

    try {
      const dataUrl = await fileToBase64(file);
      const mimeType = file.type || 'image/jpeg';
      const res = await fetch('/api/score-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: dataUrl, mimeType }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        setScanError(err.error ?? 'Could not scan photo right now.');
        return;
      }

      const data = (await res.json()) as PhotoScanResponse;
      if (data.handTileIds.length > 0 || data.bonusTileIds.length > 0) {
        setHandTileIds(data.handTileIds.slice(0, 14));
        setBonusTileIds(data.bonusTileIds);
      }
      setScanNote(data.notes);
    } catch {
      setScanError('Could not scan photo — you can still pick tiles below to score offline.');
    } finally {
      setScanning(false);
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
                setHandTileIds(SAMPLE_HAND);
                setBonusTileIds([]);
                setScanNote('Loaded sample Mixed One Suit + Red Dragon hand.');
                setScanError(null);
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-border/40 bg-elevated px-3 py-2 font-sans text-xs text-foreground hover:border-info/50"
            >
              <Sparkles className="h-3.5 w-3.5 text-highlight" aria-hidden />
              Load sample hand
            </button>

            {(handTileIds.length > 0 || bonusTileIds.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  setHandTileIds([]);
                  setBonusTileIds([]);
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
          <div className="flex items-center justify-between">
            <p className="font-display text-[10px] tracking-wider text-highlight">
              HAND TILES ({handTileIds.length}/14)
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
              {renderedHandTiles.map((tile, idx) => (
                <button
                  key={`${tile.id}-${idx}`}
                  type="button"
                  onClick={() => removeHandTileAt(idx)}
                  title={`Remove ${tile.nameEnglish}`}
                  aria-label={`Remove ${tile.nameEnglish}`}
                  className="group relative rounded focus:outline-none focus:ring-2 focus:ring-highlight"
                >
                  <MahjongTile tile={tile} width={44} height={60} />
                  <span className="absolute -right-1 -top-1 hidden rounded-full bg-background/90 p-0.5 text-accent group-hover:inline-flex">
                    <Trash2 className="h-3 w-3" aria-hidden />
                  </span>
                </button>
              ))}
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
            <p className="font-display text-[10px] tracking-wider text-muted-foreground mb-1.5">
              SEAT WIND
            </p>
            <div className="flex gap-1.5">
              {WINDS.map(w => (
                <button
                  key={w.value}
                  type="button"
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
            <p className="font-display text-[10px] tracking-wider text-muted-foreground mb-1.5">
              PREVAILING WIND
            </p>
            <div className="flex gap-1.5">
              {WINDS.map(w => (
                <button
                  key={w.value}
                  type="button"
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
                  : handTileIds.filter(id => id === face.id).length;
              const disabled =
                face.group === 'bonus'
                  ? count >= 1
                  : count >= 4 || handTileIds.length >= 14;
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
