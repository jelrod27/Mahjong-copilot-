/**
 * Server-only Gemini API wrapper using the modern @google/genai Interactions API.
 *
 * Design invariants:
 * - Never imported by web/engine/, web/presentation/, or web/scene/.
 * - Stateless (`store: false`) so gameplay snapshots and user hand photos are not retained.
 * - Graceful degradation: returns `null` when GEMINI_API_KEY is absent or a call fails,
 *   allowing every caller to fall back cleanly to deterministic offline logic.
 */

import { GoogleGenAI } from '@google/genai';

export const GEMINI_MODEL_BALANCED =
  process.env.GEMINI_MODEL_BALANCED || 'gemini-4-hydrogen';

export const GEMINI_MODEL_FAST =
  process.env.GEMINI_MODEL_FAST || 'gemini-3.5-flash-lite';

let cachedClient: GoogleGenAI | null = null;
let cachedKey: string | null = null;

function getApiKey(): string | null {
  const raw = (process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || '').trim();
  if (!raw || raw.startsWith('<')) return null;
  return raw;
}

export function isGeminiConfigured(): boolean {
  return getApiKey() !== null;
}

function getClient(): GoogleGenAI | null {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  if (!cachedClient || cachedKey !== apiKey) {
    cachedClient = new GoogleGenAI({ apiKey });
    cachedKey = apiKey;
  }
  return cachedClient;
}

/** Reset cached client between unit tests. */
export function resetGeminiClient(): void {
  cachedClient = null;
  cachedKey = null;
}

export interface GeminiTextOptions {
  prompt: string;
  systemInstruction: string;
  model?: string;
  maxOutputTokens?: number;
  temperature?: number;
  timeoutMs?: number;
}

export interface GeminiJsonOptions extends GeminiTextOptions {
  schema: Record<string, unknown>;
}

export interface GeminiVisionJsonOptions extends GeminiJsonOptions {
  imageBase64: string;
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp' | 'image/heic' | 'image/heif';
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Gemini request timed out')), timeoutMs);
    promise.then(
      val => {
        clearTimeout(timer);
        resolve(val);
      },
      err => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : trimmed;
}

export async function generateGeminiText({
  prompt,
  systemInstruction,
  model = GEMINI_MODEL_FAST,
  maxOutputTokens = 320,
  temperature = 0.5,
  timeoutMs = 15_000,
}: GeminiTextOptions): Promise<string | null> {
  const client = getClient();
  if (!client) return null;

  try {
    const interaction = await withTimeout(
      client.interactions.create({
        model,
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
        generation_config: {
          max_output_tokens: maxOutputTokens,
          temperature,
        },
      }),
      timeoutMs,
    );

    const text = interaction.output_text?.trim();
    return text || null;
  } catch {
    return null;
  }
}

export async function generateGeminiJson<T>({
  prompt,
  systemInstruction,
  schema,
  model = GEMINI_MODEL_BALANCED,
  maxOutputTokens = 512,
  temperature = 0.3,
  timeoutMs = 18_000,
}: GeminiJsonOptions): Promise<T | null> {
  const client = getClient();
  if (!client) return null;

  try {
    const interaction = await withTimeout(
      client.interactions.create({
        model,
        input: prompt,
        system_instruction: systemInstruction,
        store: false,
        generation_config: {
          max_output_tokens: maxOutputTokens,
          temperature,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      }),
      timeoutMs,
    );

    const raw = interaction.output_text;
    if (!raw) return null;
    return JSON.parse(stripJsonFences(raw)) as T;
  } catch {
    return null;
  }
}

export async function generateGeminiVisionJson<T>({
  prompt,
  imageBase64,
  mimeType,
  systemInstruction,
  schema,
  model = GEMINI_MODEL_BALANCED,
  maxOutputTokens = 768,
  temperature = 0.1,
  timeoutMs = 25_000,
}: GeminiVisionJsonOptions): Promise<T | null> {
  const client = getClient();
  if (!client) return null;

  try {
    const interaction = await withTimeout(
      client.interactions.create({
        model,
        input: [
          { type: 'text', text: prompt },
          { type: 'image', data: imageBase64, mime_type: mimeType },
        ],
        system_instruction: systemInstruction,
        store: false,
        generation_config: {
          max_output_tokens: maxOutputTokens,
          temperature,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      }),
      timeoutMs,
    );

    const raw = interaction.output_text;
    if (!raw) return null;
    return JSON.parse(stripJsonFences(raw)) as T;
  } catch {
    return null;
  }
}
