import { NextResponse } from 'next/server';
import {
  GEMINI_MODEL_BALANCED,
  generateGeminiJson,
  isGeminiConfigured,
} from '@/lib/gemini';
import { checkRateLimit, getClientIp } from '@/lib/apiRateLimit';
import type { HandReviewSummary, ReviewInsight } from '@/engine/reviewAnalyzer';

interface PostHandCoachRequest {
  mode: 'post-hand';
  summary: HandReviewSummary;
  question?: string;
}

interface LiveTipCoachRequest {
  mode: 'live-tip';
  tutorMessage: string;
  adviceType: 'discard' | 'claim' | 'general';
  handTiles: string[];
  exposedMelds?: string[];
  seatWind?: string;
  prevailingWind?: string;
  recentDiscards?: string[];
  projectedFaan?: number;
  question?: string;
}

export interface CoachResponse {
  source: 'gemini' | 'offline';
  headline: string;
  explanation: string;
  nextTip: string;
}

const VALID_OUTCOMES = new Set(['won', 'lost', 'draw']);
const VALID_INSIGHT_TYPES = new Set(['good', 'mistake', 'info']);
const VALID_ADVICE_TYPES = new Set(['discard', 'claim', 'general']);

const COACH_SCHEMA = {
  type: 'object',
  properties: {
    headline: {
      type: 'string',
      description: 'Short 4-8 word takeaway headline in Uncle Gam voice.',
    },
    explanation: {
      type: 'string',
      description: 'Clear 2-3 sentence Hong Kong Mahjong explanation grounded strictly in the provided engine facts.',
    },
    nextTip: {
      type: 'string',
      description: 'One concrete actionable habit to try next turn or next hand.',
    },
  },
  required: ['headline', 'explanation', 'nextTip'],
};

const UNCLE_GAM_SYSTEM_INSTRUCTION = `You are Uncle Gam, a warm, seasoned Hong Kong Old Style Mahjong mentor at the Jade Parlour.
Rules you must follow:
- Explain Hong Kong Mahjong clearly for a learner in concise, encouraging language (no fluff, no markdown tables).
- NEVER invent tiles, fan counts, or shanten numbers that contradict the deterministic engine facts provided in the prompt.
- Use Hong Kong terminology: Hand (one deal), Round (4 hands sharing prevailing wind), Fan / Faan, Chow, Pung, Kong, Tenpai, Shanten.
- Keep headline under 10 words, explanation to 2-3 sentences, and nextTip to 1 sentence.`;

function isStringArray(val: unknown): val is string[] {
  return Array.isArray(val) && val.every(item => typeof item === 'string');
}

function isRecord(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

function parseHandReviewSummary(raw: unknown): HandReviewSummary | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.outcome !== 'string' || !VALID_OUTCOMES.has(raw.outcome)) return null;
  if (raw.winnerName !== null && typeof raw.winnerName !== 'string') return null;
  if (typeof raw.isSelfDrawn !== 'boolean' || typeof raw.dealtIn !== 'boolean') return null;
  if (raw.winningTileName !== null && typeof raw.winningTileName !== 'string') return null;
  if (typeof raw.seatWind !== 'string' || typeof raw.prevailingWind !== 'string') return null;
  if (!isStringArray(raw.playerHandTiles)) return null;
  if (!isStringArray(raw.playerExposedMelds)) return null;
  if (!isStringArray(raw.playerDiscards)) return null;
  if (
    typeof raw.flowerCount !== 'number' ||
    typeof raw.passedClaimCount !== 'number' ||
    typeof raw.totalTurns !== 'number'
  ) {
    return null;
  }
  if (raw.finalShanten !== null && typeof raw.finalShanten !== 'number') return null;

  if (!Array.isArray(raw.deterministicInsights)) return null;
  const deterministicInsights: ReviewInsight[] = [];
  for (const item of raw.deterministicInsights) {
    if (
      !isRecord(item) ||
      typeof item.type !== 'string' ||
      !VALID_INSIGHT_TYPES.has(item.type) ||
      typeof item.message !== 'string'
    ) {
      return null;
    }
    deterministicInsights.push({
      type: item.type as ReviewInsight['type'],
      message: item.message,
    });
  }

  let scoring: HandReviewSummary['scoring'] = null;
  if (raw.scoring !== null) {
    if (
      !isRecord(raw.scoring) ||
      typeof raw.scoring.totalFan !== 'number' ||
      typeof raw.scoring.totalPoints !== 'number' ||
      (raw.scoring.handName !== undefined && typeof raw.scoring.handName !== 'string') ||
      !Array.isArray(raw.scoring.fans)
    ) {
      return null;
    }
    const fans: Array<{ name: string; fan: number }> = [];
    for (const f of raw.scoring.fans) {
      if (!isRecord(f) || typeof f.name !== 'string' || typeof f.fan !== 'number') {
        return null;
      }
      fans.push({ name: f.name, fan: f.fan });
    }
    scoring = {
      totalFan: raw.scoring.totalFan,
      totalPoints: raw.scoring.totalPoints,
      handName: raw.scoring.handName,
      fans,
    };
  }

  return {
    outcome: raw.outcome as HandReviewSummary['outcome'],
    winnerName: raw.winnerName,
    isSelfDrawn: raw.isSelfDrawn,
    dealtIn: raw.dealtIn,
    winningTileName: raw.winningTileName,
    seatWind: raw.seatWind,
    prevailingWind: raw.prevailingWind,
    playerHandTiles: raw.playerHandTiles,
    playerExposedMelds: raw.playerExposedMelds,
    playerDiscards: raw.playerDiscards,
    flowerCount: raw.flowerCount,
    passedClaimCount: raw.passedClaimCount,
    totalTurns: raw.totalTurns,
    finalShanten: raw.finalShanten,
    scoring,
    deterministicInsights,
  };
}

function buildOfflinePostHandFallback(summary: HandReviewSummary): CoachResponse {
  const first = summary.deterministicInsights[0]?.message;
  const second = summary.deterministicInsights[1]?.message;

  if (summary.outcome === 'won') {
    return {
      source: 'offline',
      headline: summary.isSelfDrawn ? 'Clean self-drawn finish' : 'Well-timed claim win',
      explanation: [first, second].filter(Boolean).join(' ') ||
        'You completed your hand cleanly and collected the table payout.',
      nextTip: 'Keep tracking which suits opponents discard early so you can spot fast fan patterns.',
    };
  }

  if (summary.dealtIn) {
    return {
      source: 'offline',
      headline: 'Watch late-hand deal-in danger',
      explanation: first ||
        `Your discard of ${summary.winningTileName ?? 'a live tile'} completed an opponent's hand.`,
      nextTip: 'Once an opponent shows two or more exposed melds, prefer tiles already seen in the discard pool.',
    };
  }

  return {
    source: 'offline',
    headline: summary.finalShanten === 0 ? 'Right on the doorstep (Tenpai)' : 'Steady progress on shape',
    explanation: [first, second].filter(Boolean).join(' ') ||
      'This hand went another way, but your discards give good clues for the next deal.',
    nextTip: 'Discard isolated winds and 1/9 terminals early unless you are building an All Pungs or One Suit hand.',
  };
}

function buildOfflineLiveTipFallback(body: LiveTipCoachRequest): CoachResponse {
  return {
    source: 'offline',
    headline: body.adviceType === 'claim' ? 'Weigh speed against fan value' : 'Engine discard read',
    explanation: body.tutorMessage,
    nextTip: body.adviceType === 'claim'
      ? 'Claiming speeds up your hand, but remember an exposed hand gives up the +1 Concealed fan.'
      : 'Favor keeping connected middle tiles (3–7) and pairs over isolated edge or honor tiles.',
  };
}

function sanitizeQuestion(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim().slice(0, 240);
  return trimmed.length > 0 ? trimmed : undefined;
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`coach:${ip}`, 20, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many coaching requests. Please wait a moment.' },
      { status: 429 },
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!isRecord(rawBody) || (rawBody.mode !== 'post-hand' && rawBody.mode !== 'live-tip')) {
    return NextResponse.json({ error: 'Invalid coach request mode.' }, { status: 400 });
  }

  const question = sanitizeQuestion(rawBody.question);

  if (rawBody.mode === 'post-hand') {
    const summary = parseHandReviewSummary(rawBody.summary);
    if (!summary) {
      return NextResponse.json({ error: 'Invalid or incomplete hand review summary.' }, { status: 400 });
    }

    const fallback = buildOfflinePostHandFallback(summary);
    if (!isGeminiConfigured()) {
      return NextResponse.json(fallback);
    }

    const prompt = [
      'Analyze this completed Hong Kong Mahjong hand using ONLY the facts below:',
      JSON.stringify({
        outcome: summary.outcome,
        winnerName: summary.winnerName,
        isSelfDrawn: summary.isSelfDrawn,
        dealtIn: summary.dealtIn,
        winningTileName: summary.winningTileName,
        seatWind: summary.seatWind,
        prevailingWind: summary.prevailingWind,
        playerHandTiles: summary.playerHandTiles.slice(0, 18),
        playerExposedMelds: summary.playerExposedMelds.slice(0, 4),
        playerDiscards: summary.playerDiscards.slice(-12),
        flowerCount: summary.flowerCount,
        passedClaimCount: summary.passedClaimCount,
        finalShanten: summary.finalShanten,
        scoring: summary.scoring,
        engineInsights: summary.deterministicInsights.map(i => i.message),
      }),
      question ? `Player's specific question: "${question}"` : 'Give a clear post-hand coaching breakdown.',
    ].join('\n');

    const result = await generateGeminiJson<Partial<Omit<CoachResponse, 'source'>>>({
      prompt,
      systemInstruction: UNCLE_GAM_SYSTEM_INSTRUCTION,
      schema: COACH_SCHEMA,
      model: GEMINI_MODEL_BALANCED,
      maxOutputTokens: 320,
      temperature: 0.4,
    });

    const headline = typeof result?.headline === 'string' ? result.headline.trim() : '';
    const explanation = typeof result?.explanation === 'string' ? result.explanation.trim() : '';
    const nextTip = typeof result?.nextTip === 'string' ? result.nextTip.trim() : '';

    if (!headline || !explanation || !nextTip) {
      return NextResponse.json(fallback);
    }

    return NextResponse.json({
      source: 'gemini',
      headline,
      explanation,
      nextTip,
    } satisfies CoachResponse);
  }

  // mode === 'live-tip'
  if (
    typeof rawBody.tutorMessage !== 'string' ||
    !rawBody.tutorMessage.trim() ||
    typeof rawBody.adviceType !== 'string' ||
    !VALID_ADVICE_TYPES.has(rawBody.adviceType) ||
    !isStringArray(rawBody.handTiles)
  ) {
    return NextResponse.json({ error: 'Invalid live-tip payload.' }, { status: 400 });
  }

  const liveBody: LiveTipCoachRequest = {
    mode: 'live-tip',
    tutorMessage: rawBody.tutorMessage,
    adviceType: rawBody.adviceType as LiveTipCoachRequest['adviceType'],
    handTiles: rawBody.handTiles,
    exposedMelds: isStringArray(rawBody.exposedMelds) ? rawBody.exposedMelds : [],
    seatWind: typeof rawBody.seatWind === 'string' ? rawBody.seatWind : undefined,
    prevailingWind: typeof rawBody.prevailingWind === 'string' ? rawBody.prevailingWind : undefined,
    recentDiscards: isStringArray(rawBody.recentDiscards) ? rawBody.recentDiscards : [],
    projectedFaan: typeof rawBody.projectedFaan === 'number' ? rawBody.projectedFaan : undefined,
    question,
  };

  const fallback = buildOfflineLiveTipFallback(liveBody);
  if (!isGeminiConfigured()) {
    return NextResponse.json(fallback);
  }

  const prompt = [
    'Explain why the deterministic Mahjong tutor gave this live recommendation:',
    JSON.stringify({
      adviceType: liveBody.adviceType,
      tutorMessage: liveBody.tutorMessage.slice(0, 400),
      seatWind: liveBody.seatWind,
      prevailingWind: liveBody.prevailingWind,
      handTiles: liveBody.handTiles.slice(0, 18),
      exposedMelds: (liveBody.exposedMelds ?? []).slice(0, 4),
      recentDiscards: (liveBody.recentDiscards ?? []).slice(-10),
      projectedFaan: liveBody.projectedFaan,
    }),
    question ? `Player's question: "${question}"` : 'Explain the reasoning clearly in plain English.',
  ].join('\n');

  const result = await generateGeminiJson<Partial<Omit<CoachResponse, 'source'>>>({
    prompt,
    systemInstruction: UNCLE_GAM_SYSTEM_INSTRUCTION,
    schema: COACH_SCHEMA,
    model: GEMINI_MODEL_BALANCED,
    maxOutputTokens: 280,
    temperature: 0.35,
  });

  const headline = typeof result?.headline === 'string' ? result.headline.trim() : '';
  const explanation = typeof result?.explanation === 'string' ? result.explanation.trim() : '';
  const nextTip = typeof result?.nextTip === 'string' ? result.nextTip.trim() : '';

  if (!headline || !explanation || !nextTip) {
    return NextResponse.json(fallback);
  }

  return NextResponse.json({
    source: 'gemini',
    headline,
    explanation,
    nextTip,
  } satisfies CoachResponse);
}
