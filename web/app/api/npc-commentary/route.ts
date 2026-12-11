import { NextResponse } from 'next/server';
import { NPCS, type NpcId } from '@/content/npcs';
import {
  GEMINI_MODEL_FAST,
  generateGeminiJson,
  isGeminiConfigured,
} from '@/lib/gemini';
import { checkRateLimit, getClientIp } from '@/lib/apiRateLimit';

type DialogueKind = 'preMatch' | 'winMatch' | 'loseMatch';

interface NpcCommentaryRequest {
  npcId: string;
  kind: DialogueKind;
  floorNumber?: number;
  floorName?: string;
  playerScore?: number;
  rivalScore?: number;
  handsPlayed?: number;
}

export interface NpcCommentaryResponse {
  source: 'gemini' | 'static';
  line: string;
  gamLine: string | null;
}

const VALID_KINDS = new Set<DialogueKind>(['preMatch', 'winMatch', 'loseMatch']);

const COMMENTARY_SCHEMA = {
  type: 'object',
  properties: {
    line: {
      type: 'string',
      description: '1-2 punchy in-character sentences spoken by the rival (max 160 chars).',
    },
    gamLine: {
      type: 'string',
      description: 'Optional 1-sentence remark from Uncle Gam for winMatch/loseMatch (empty string for preMatch).',
    },
  },
  required: ['line', 'gamLine'],
};

const SYSTEM_INSTRUCTION = `You write brief, vivid dialogue for rivals in "16-Bit Mahjong" inside the Jade Parlour (a Hong Kong Mahjong tower).
Style rules:
- Stay strictly in character using the rival's archetype, blurb, and sample lines.
- Max 2 short sentences for the rival (under 160 characters). Never break character or mention AI.
- For winMatch or loseMatch, also provide a 1-sentence warm, dry remark from Uncle Gam (the parlour mentor). For preMatch, set gamLine to "".`;

function isValidNpcId(value: unknown): value is NpcId {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(NPCS, value);
}

function getStaticFallback(npcId: NpcId, kind: DialogueKind): NpcCommentaryResponse {
  const npc = NPCS[npcId];
  const lines = npc.dialogue?.[kind] ?? [];
  const line = lines[0] ?? '';
  const gamLine =
    kind === 'winMatch'
      ? (NPCS.gam.dialogue?.winMatch[0] ?? null)
      : kind === 'loseMatch'
        ? (NPCS.gam.dialogue?.loseMatch[0] ?? null)
        : null;
  return { source: 'static', line, gamLine };
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`npc-commentary:${ip}`, 30, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many commentary requests.' },
      { status: 429 },
    );
  }

  let body: NpcCommentaryRequest;
  try {
    body = (await request.json()) as NpcCommentaryRequest;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (
    !body ||
    !isValidNpcId(body.npcId) ||
    !VALID_KINDS.has(body.kind)
  ) {
    return NextResponse.json({ error: 'Invalid NPC commentary payload.' }, { status: 400 });
  }

  const npcId = body.npcId;
  const npc = NPCS[npcId];
  const fallback = getStaticFallback(npcId, body.kind);

  if (!isGeminiConfigured()) {
    return NextResponse.json(fallback);
  }

  const sampleLines = npc.dialogue?.[body.kind] ?? [];
  const prompt = JSON.stringify({
    rival: {
      name: npc.name,
      archetype: npc.archetype,
      blurb: npc.blurb,
      sampleLines,
    },
    encounter: {
      kind: body.kind,
      floorNumber: body.floorNumber,
      floorName: body.floorName,
      playerScore: body.playerScore,
      rivalScore: body.rivalScore,
      handsPlayed: body.handsPlayed,
    },
  });

  const generated = await generateGeminiJson<{ line?: unknown; gamLine?: unknown }>({
    prompt,
    systemInstruction: SYSTEM_INSTRUCTION,
    schema: COMMENTARY_SCHEMA,
    model: GEMINI_MODEL_FAST,
    maxOutputTokens: 160,
    temperature: 0.8,
  });

  const generatedLine = typeof generated?.line === 'string' ? generated.line.trim() : '';
  if (!generatedLine) {
    return NextResponse.json(fallback);
  }

  const rawGamLine = typeof generated?.gamLine === 'string' ? generated.gamLine.trim() : '';
  const dynamicGamLine =
    body.kind === 'preMatch'
      ? null
      : rawGamLine || fallback.gamLine;

  return NextResponse.json({
    source: 'gemini',
    line: generatedLine,
    gamLine: dynamicGamLine,
  } satisfies NpcCommentaryResponse);
}
