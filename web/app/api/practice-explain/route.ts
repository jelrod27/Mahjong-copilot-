import { NextResponse } from 'next/server';
import { GLOSSARY } from '@/content/glossary';
import {
  GEMINI_MODEL_FAST,
  generateGeminiJson,
  isGeminiConfigured,
} from '@/lib/gemini';
import { checkRateLimit, getClientIp } from '@/lib/apiRateLimit';

type PracticeQuizType = 'tile-quiz' | 'scoring-quiz' | 'hand-recognition';

interface PracticeExplainRequest {
  quizType: PracticeQuizType;
  prompt: string;
  selectedAnswer: string;
  correctAnswer: string;
  staticExplanation: string;
}

export interface PracticeExplainResponse {
  source: 'gemini' | 'offline';
  explanation: string;
  memoryHook: string;
}

const VALID_QUIZ_TYPES = new Set<PracticeQuizType>([
  'tile-quiz',
  'scoring-quiz',
  'hand-recognition',
]);

const EXPLAIN_SCHEMA = {
  type: 'object',
  properties: {
    explanation: {
      type: 'string',
      description: '2-3 concise sentences explaining why the selected answer missed and why the correct answer holds under Hong Kong Mahjong rules.',
    },
    memoryHook: {
      type: 'string',
      description: 'One short rule-of-thumb memory hook (under 120 chars) so the learner spots this next time.',
    },
  },
  required: ['explanation', 'memoryHook'],
};

const SYSTEM_INSTRUCTION = `You are a concise, encouraging Hong Kong Old Style Mahjong tutor helping a student who just missed a practice quiz question.
Rules:
- Directly address why their chosen answer was wrong vs the correct answer.
- Never contradict the provided correctAnswer or staticExplanation.
- Use the provided glossary definitions when relevant.
- Keep explanation to 2-3 clear sentences and memoryHook to 1 punchy sentence.`;

function findRelevantGlossary(text: string): Array<{ term: string; definition: string }> {
  const lower = text.toLowerCase();
  const matches: Array<{ term: string; definition: string }> = [];
  for (const entry of GLOSSARY) {
    const needles = [entry.term.toLowerCase(), ...(entry.aliases?.map(a => a.toLowerCase()) ?? [])];
    if (needles.some(n => lower.includes(n))) {
      matches.push({ term: entry.term, definition: entry.definition });
    }
    if (matches.length >= 4) break;
  }
  return matches;
}

function buildOfflineFallback(body: PracticeExplainRequest): PracticeExplainResponse {
  const hooks: Record<PracticeQuizType, string> = {
    'tile-quiz': 'Group tiles mentally into 3 suits (Dots, Bamboo, Characters), 7 Honors, and 8 Bonus tiles.',
    'scoring-quiz': 'Add structural pattern fans first, then win/concealed bonuses, then seat flowers or No Flowers (+1).',
    'hand-recognition': 'Check 14 tiles total first, then look for 4 complete sets (chows/pungs) plus 1 exact pair.',
  };

  return {
    source: 'offline',
    explanation: `You picked "${body.selectedAnswer}", while the answer is "${body.correctAnswer}". ${body.staticExplanation}`,
    memoryHook: hooks[body.quizType],
  };
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`practice-explain:${ip}`, 25, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many explanation requests. Please wait a moment.' },
      { status: 429 },
    );
  }

  let body: PracticeExplainRequest;
  try {
    body = (await request.json()) as PracticeExplainRequest;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  if (
    !body ||
    !VALID_QUIZ_TYPES.has(body.quizType) ||
    typeof body.prompt !== 'string' ||
    typeof body.selectedAnswer !== 'string' ||
    typeof body.correctAnswer !== 'string' ||
    typeof body.staticExplanation !== 'string'
  ) {
    return NextResponse.json({ error: 'Invalid practice explanation request.' }, { status: 400 });
  }

  const fallback = buildOfflineFallback(body);
  if (!isGeminiConfigured()) {
    return NextResponse.json(fallback);
  }

  const relevantGlossary = findRelevantGlossary(
    `${body.prompt} ${body.staticExplanation} ${body.correctAnswer} ${body.selectedAnswer}`,
  );

  const prompt = JSON.stringify({
    quizType: body.quizType,
    question: body.prompt.slice(0, 500),
    studentPicked: body.selectedAnswer.slice(0, 120),
    correctAnswer: body.correctAnswer.slice(0, 120),
    authoritativeExplanation: body.staticExplanation.slice(0, 500),
    glossaryContext: relevantGlossary,
  });

  const generated = await generateGeminiJson<Omit<PracticeExplainResponse, 'source'>>({
    prompt,
    systemInstruction: SYSTEM_INSTRUCTION,
    schema: EXPLAIN_SCHEMA,
    model: GEMINI_MODEL_FAST,
    maxOutputTokens: 240,
    temperature: 0.35,
  });

  if (!generated?.explanation?.trim() || !generated?.memoryHook?.trim()) {
    return NextResponse.json(fallback);
  }

  return NextResponse.json({
    source: 'gemini',
    explanation: generated.explanation.trim(),
    memoryHook: generated.memoryHook.trim(),
  } satisfies PracticeExplainResponse);
}
