import { NextResponse } from 'next/server';
import {
  GEMINI_MODEL_BALANCED,
  generateGeminiJson,
  isGeminiConfigured,
} from '@/lib/gemini';
import { checkRateLimit, getClientIp } from '@/lib/apiRateLimit';
import type { HandReviewSummary } from '@/engine/reviewAnalyzer';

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

type CoachRequest = PostHandCoachRequest | LiveTipCoachRequest;

export interface CoachResponse {
  source: 'gemini' | 'offline';
  headline: string;
  explanation: string;
  nextTip: string;
}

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

  let body: CoachRequest;
  try {
    body = (await request.json()) as CoachRequest;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (!body || (body.mode !== 'post-hand' && body.mode !== 'live-tip')) {
    return NextResponse.json({ error: 'Invalid coach request mode.' }, { status: 400 });
  }

  const question = sanitizeQuestion(body.question);

  if (body.mode === 'post-hand') {
    if (!body.summary || !Array.isArray(body.summary.playerHandTiles)) {
      return NextResponse.json({ error: 'Missing hand review summary.' }, { status: 400 });
    }

    const fallback = buildOfflinePostHandFallback(body.summary);
    if (!isGeminiConfigured()) {
      return NextResponse.json(fallback);
    }

    const prompt = [
      'Analyze this completed Hong Kong Mahjong hand using ONLY the facts below:',
      JSON.stringify({
        outcome: body.summary.outcome,
        winnerName: body.summary.winnerName,
        isSelfDrawn: body.summary.isSelfDrawn,
        dealtIn: body.summary.dealtIn,
        winningTileName: body.summary.winningTileName,
        seatWind: body.summary.seatWind,
        prevailingWind: body.summary.prevailingWind,
        playerHandTiles: body.summary.playerHandTiles.slice(0, 18),
        playerExposedMelds: body.summary.playerExposedMelds.slice(0, 4),
        playerDiscards: body.summary.playerDiscards.slice(-12),
        flowerCount: body.summary.flowerCount,
        passedClaimCount: body.summary.passedClaimCount,
        finalShanten: body.summary.finalShanten,
        scoring: body.summary.scoring,
        engineInsights: body.summary.deterministicInsights.map(i => i.message),
      }),
      question ? `Player's specific question: "${question}"` : 'Give a clear post-hand coaching breakdown.',
    ].join('\n');

    const result = await generateGeminiJson<Omit<CoachResponse, 'source'>>({
      prompt,
      systemInstruction: UNCLE_GAM_SYSTEM_INSTRUCTION,
      schema: COACH_SCHEMA,
      model: GEMINI_MODEL_BALANCED,
      maxOutputTokens: 320,
      temperature: 0.4,
    });

    if (!result?.headline || !result?.explanation || !result?.nextTip) {
      return NextResponse.json(fallback);
    }

    return NextResponse.json({
      source: 'gemini',
      headline: result.headline,
      explanation: result.explanation,
      nextTip: result.nextTip,
    } satisfies CoachResponse);
  }

  // mode === 'live-tip'
  if (typeof body.tutorMessage !== 'string' || !body.tutorMessage.trim()) {
    return NextResponse.json({ error: 'Missing tutorMessage.' }, { status: 400 });
  }

  const fallback = buildOfflineLiveTipFallback(body);
  if (!isGeminiConfigured()) {
    return NextResponse.json(fallback);
  }

  const prompt = [
    'Explain why the deterministic Mahjong tutor gave this live recommendation:',
    JSON.stringify({
      adviceType: body.adviceType,
      tutorMessage: body.tutorMessage.slice(0, 400),
      seatWind: body.seatWind,
      prevailingWind: body.prevailingWind,
      handTiles: Array.isArray(body.handTiles) ? body.handTiles.slice(0, 18) : [],
      exposedMelds: Array.isArray(body.exposedMelds) ? body.exposedMelds.slice(0, 4) : [],
      recentDiscards: Array.isArray(body.recentDiscards) ? body.recentDiscards.slice(-10) : [],
      projectedFaan: body.projectedFaan,
    }),
    question ? `Player's question: "${question}"` : 'Explain the reasoning clearly in plain English.',
  ].join('\n');

  const result = await generateGeminiJson<Omit<CoachResponse, 'source'>>({
    prompt,
    systemInstruction: UNCLE_GAM_SYSTEM_INSTRUCTION,
    schema: COACH_SCHEMA,
    model: GEMINI_MODEL_BALANCED,
    maxOutputTokens: 280,
    temperature: 0.35,
  });

  if (!result?.headline || !result?.explanation || !result?.nextTip) {
    return NextResponse.json(fallback);
  }

  return NextResponse.json({
    source: 'gemini',
    headline: result.headline,
    explanation: result.explanation,
    nextTip: result.nextTip,
  } satisfies CoachResponse);
}
