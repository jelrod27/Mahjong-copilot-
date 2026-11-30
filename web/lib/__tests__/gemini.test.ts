import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const createMock = vi.hoisted(() => vi.fn());

vi.mock('@google/genai', () => ({
  GoogleGenAI: class MockGoogleGenAI {
    interactions = { create: createMock };
  },
}));

import {
  isGeminiConfigured,
  resetGeminiClient,
  generateGeminiText,
  generateGeminiJson,
  generateGeminiVisionJson,
  GEMINI_MODEL_BALANCED,
  GEMINI_MODEL_FAST,
} from '../gemini';

describe('gemini server helper', () => {
  const origGeminiKey = process.env.GEMINI_API_KEY;
  const origGoogleKey = process.env.GOOGLE_API_KEY;

  beforeEach(() => {
    createMock.mockReset();
    resetGeminiClient();
    delete process.env.GEMINI_API_KEY;
    delete process.env.GOOGLE_API_KEY;
  });

  afterEach(() => {
    if (origGeminiKey !== undefined) process.env.GEMINI_API_KEY = origGeminiKey;
    else delete process.env.GEMINI_API_KEY;
    if (origGoogleKey !== undefined) process.env.GOOGLE_API_KEY = origGoogleKey;
    else delete process.env.GOOGLE_API_KEY;
  });

  it('reports unconfigured and returns null when API key is missing or placeholder', async () => {
    expect(isGeminiConfigured()).toBe(false);
    expect(
      await generateGeminiText({ prompt: 'hi', systemInstruction: 'sys' }),
    ).toBeNull();

    process.env.GEMINI_API_KEY = '<your-gemini-api-key>';
    expect(isGeminiConfigured()).toBe(false);
    expect(createMock).not.toHaveBeenCalled();
  });

  it('calls interactions.create with store: false for text generation', async () => {
    process.env.GEMINI_API_KEY = 'test-key-123';
    createMock.mockResolvedValue({ output_text: '  Discard 9 Bamboo first.  ' });

    expect(isGeminiConfigured()).toBe(true);
    const out = await generateGeminiText({
      prompt: 'What should I discard?',
      systemInstruction: 'You are Uncle Gam.',
    });

    expect(out).toBe('Discard 9 Bamboo first.');
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: GEMINI_MODEL_FAST,
        input: 'What should I discard?',
        system_instruction: 'You are Uncle Gam.',
        store: false,
      }),
      expect.objectContaining({ timeout_ms: 15_000 }),
    );
  });

  it('parses structured JSON output and strips markdown fences', async () => {
    process.env.GEMINI_API_KEY = 'test-key-123';
    createMock.mockResolvedValue({
      output_text: '```json\n{"summary":"Nice pung","tips":["Watch honors"]}\n```',
    });

    const out = await generateGeminiJson<{ summary: string; tips: string[] }>({
      prompt: 'Review hand',
      systemInstruction: 'Coach',
      schema: { type: 'object' },
    });

    expect(out).toEqual({ summary: 'Nice pung', tips: ['Watch honors'] });
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        model: GEMINI_MODEL_BALANCED,
        store: false,
        response_format: expect.objectContaining({
          type: 'text',
          mime_type: 'application/json',
        }),
      }),
      expect.objectContaining({ timeout_ms: 18_000 }),
    );
  });

  it('sends multimodal image block for vision JSON extraction', async () => {
    process.env.GEMINI_API_KEY = 'test-key-123';
    createMock.mockResolvedValue({
      output_text: '{"tiles":["bamboo_1"]}',
    });

    const out = await generateGeminiVisionJson<{ tiles: string[] }>({
      prompt: 'Identify tiles',
      imageBase64: 'AAAA',
      mimeType: 'image/jpeg',
      systemInstruction: 'Vision parser',
      schema: { type: 'object' },
    });

    expect(out).toEqual({ tiles: ['bamboo_1'] });
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({
        input: [
          { type: 'text', text: 'Identify tiles' },
          { type: 'image', data: 'AAAA', mime_type: 'image/jpeg' },
        ],
        store: false,
      }),
      expect.objectContaining({ timeout_ms: 25_000 }),
    );
  });

  it('returns null gracefully when SDK throws or returns invalid JSON', async () => {
    process.env.GEMINI_API_KEY = 'test-key-123';
    createMock.mockRejectedValueOnce(new Error('network error'));
    expect(await generateGeminiText({ prompt: 'hi', systemInstruction: 'sys' })).toBeNull();

    createMock.mockResolvedValueOnce({ output_text: 'not-json' });
    expect(
      await generateGeminiJson({ prompt: 'hi', systemInstruction: 'sys', schema: { type: 'object' } }),
    ).toBeNull();
  });
});
