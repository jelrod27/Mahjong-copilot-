import { NextResponse } from 'next/server';
import {
  GEMINI_MODEL_BALANCED,
  generateGeminiVisionJson,
  isGeminiConfigured,
} from '@/lib/gemini';
import { checkRateLimit, getClientIp } from '@/lib/apiRateLimit';
import { ALL_TILE_IDS, sanitizeTileIds } from '@/lib/handPhotoParser';
import type { TileId } from '@/models/Tile';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
] as const);

type AllowedMimeType =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'image/heic'
  | 'image/heif';

// ~5 MB raw image -> ~6.7 MB base64 + JSON envelope overhead
const MAX_BASE64_LENGTH = 7_000_000;
const MAX_BODY_BYTES = 7_500_000;

interface PhotoScanRequest {
  imageBase64: string;
  mimeType: string;
}

export interface PhotoScanResponse {
  source: 'gemini' | 'offline';
  handTileIds: TileId[];
  bonusTileIds: TileId[];
  confidence: 'high' | 'medium' | 'low';
  notes: string;
}

const PHOTO_SCAN_SCHEMA = {
  type: 'object',
  properties: {
    tiles: {
      type: 'array',
      description: 'Ordered list of every visible Mahjong tile ID from left to right.',
      items: {
        type: 'string',
        enum: ALL_TILE_IDS,
      },
    },
    confidence: {
      type: 'string',
      enum: ['high', 'medium', 'low'],
    },
    notes: {
      type: 'string',
      description: 'Short 1-sentence note flagging any blurry, angled, or uncertain tiles for the player to double-check.',
    },
  },
  required: ['tiles', 'confidence', 'notes'],
};

const VISION_SYSTEM_INSTRUCTION = `You are a Hong Kong Mahjong tile recognition assistant.
Inspect the user's photo of physical Mahjong tiles and identify every clearly visible face-up tile from left to right.
Use ONLY the exact canonical tile IDs from the schema enum:
- Suits: bamboo_1..bamboo_9 (1 Bamboo is the bird), character_1..character_9 (Wan/萬), dot_1..dot_9 (Circles/筒)
- Winds: wind_east (東), wind_south (南), wind_west (西), wind_north (北)
- Dragons: dragon_red (中), dragon_green (發), dragon_white (blank/framed)
- Flowers: flower_Plum (1/梅), flower_Orchid (2/蘭), flower_Chrysanthemum (3/菊), flower_Bamboo (4/竹)
- Seasons: season_Spring (1/春), season_Summer (2/夏), season_Autumn (3/秋), season_Winter (4/冬)
Never guess tiles that are face-down or cropped out; note any uncertain tiles in "notes" so the user can adjust them before scoring.`;

async function readTextWithByteLimit(
  request: Request,
  maxBytes: number,
): Promise<{ text: string } | { tooLarge: true }> {
  if (!request.body) {
    const text = await request.text();
    if (new TextEncoder().encode(text).byteLength > maxBytes) {
      return { tooLarge: true };
    }
    return { text };
  }

  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let text = '';

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel();
        return { tooLarge: true };
      }
      text += decoder.decode(value, { stream: true });
    }
    text += decoder.decode();
    return { text };
  } finally {
    reader.releaseLock();
  }
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`score-photo:${ip}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many photo scans. Please wait a minute before scanning again.' },
      { status: 429 },
    );
  }

  const readResult = await readTextWithByteLimit(request, MAX_BODY_BYTES);
  if ('tooLarge' in readResult) {
    return NextResponse.json(
      { error: 'Request payload is too large. Please use a photo under 5 MB.' },
      { status: 413 },
    );
  }

  let body: PhotoScanRequest;
  try {
    body = JSON.parse(readResult.text) as PhotoScanRequest;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (
    !body ||
    typeof body.imageBase64 !== 'string' ||
    !body.imageBase64.trim() ||
    typeof body.mimeType !== 'string' ||
    !ALLOWED_MIME_TYPES.has(body.mimeType as AllowedMimeType)
  ) {
    return NextResponse.json(
      { error: 'Provide a valid JPEG, PNG, WebP, or HEIC image.' },
      { status: 400 },
    );
  }

  // Strip optional data URL prefix if client sent one
  const cleanedBase64 = body.imageBase64.replace(/^data:[^;]+;base64,/, '').trim();
  if (cleanedBase64.length > MAX_BASE64_LENGTH) {
    return NextResponse.json(
      { error: 'Image is too large. Please use a photo under 5 MB.' },
      { status: 413 },
    );
  }

  if (!isGeminiConfigured()) {
    return NextResponse.json({
      source: 'offline',
      handTileIds: [],
      bonusTileIds: [],
      confidence: 'low',
      notes: 'Gemini vision is not configured on this server yet — tap tiles below to score your hand directly with the Hong Kong engine.',
    } satisfies PhotoScanResponse);
  }

  const parsed = await generateGeminiVisionJson<{
    tiles?: unknown;
    confidence?: unknown;
    notes?: unknown;
  }>({
    prompt: 'Identify every face-up Hong Kong Mahjong tile in this photo.',
    imageBase64: cleanedBase64,
    mimeType: body.mimeType as AllowedMimeType,
    systemInstruction: VISION_SYSTEM_INSTRUCTION,
    schema: PHOTO_SCAN_SCHEMA,
    model: GEMINI_MODEL_BALANCED,
    maxOutputTokens: 768,
    temperature: 0.1,
  });

  if (!parsed || !Array.isArray(parsed.tiles)) {
    return NextResponse.json({
      source: 'offline',
      handTileIds: [],
      bonusTileIds: [],
      confidence: 'low',
      notes: 'Could not read the tiles automatically — please add or adjust them manually below.',
    } satisfies PhotoScanResponse);
  }

  const { handTileIds, bonusTileIds } = sanitizeTileIds(parsed.tiles);
  const confidence =
    parsed.confidence === 'high' || parsed.confidence === 'medium' || parsed.confidence === 'low'
      ? parsed.confidence
      : 'medium';
  const notes =
    (typeof parsed.notes === 'string' && parsed.notes.trim()) ||
    `Detected ${handTileIds.length} hand tiles and ${bonusTileIds.length} bonus tiles. Double-check any tile by tapping it.`;

  return NextResponse.json({
    source: 'gemini',
    handTileIds,
    bonusTileIds,
    confidence,
    notes,
  } satisfies PhotoScanResponse);
}
