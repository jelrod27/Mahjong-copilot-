import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  isGeminiConfigured: vi.fn(),
  generateGeminiJson: vi.fn(),
}));

vi.mock('@/lib/gemini', () => ({
  GEMINI_MODEL_FAST: 'gemini-3.5-flash-lite',
  isGeminiConfigured: mocks.isGeminiConfigured,
  generateGeminiJson: mocks.generateGeminiJson,
}));

import { POST } from '../route';
import { resetRateLimits } from '@/lib/apiRateLimit';

describe('POST /api/practice-explain', () => {
  beforeEach(() => {
    mocks.isGeminiConfigured.mockReset();
    mocks.generateGeminiJson.mockReset();
    resetRateLimits();
  });

  it('rejects invalid quizType or missing fields with 400', async () => {
    const req = new Request('http://localhost/api/practice-explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ quizType: 'bad-quiz' }),
    });
    expect((await POST(req)).status).toBe(400);
  });

  it('returns deterministic offline tip when Gemini is not configured', async () => {
    mocks.isGeminiConfigured.mockReturnValue(false);

    const req = new Request('http://localhost/api/practice-explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quizType: 'scoring-quiz',
        prompt: 'Mixed hand with 1 dragon pung. Concealed. No flowers.',
        selectedAnswer: '2 fan',
        correctAnswer: '3 fan',
        staticExplanation: 'Dragon Pung (1) + Concealed (1) + No Flowers (1) = 3 fan.',
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('offline');
    expect(data.explanation).toContain('2 fan');
    expect(data.explanation).toContain('3 fan');
    expect(data.memoryHook.length).toBeGreaterThan(0);
  });

  it('returns Gemini tailored explanation when configured', async () => {
    mocks.isGeminiConfigured.mockReturnValue(true);
    mocks.generateGeminiJson.mockResolvedValue({
      explanation: 'You counted the Dragon Pung and Concealed bonus, but forgot the +1 No Flowers fan.',
      memoryHook: 'Always check flowers last — zero bonus tiles still awards +1 fan in HK rules.',
    });

    const req = new Request('http://localhost/api/practice-explain', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        quizType: 'scoring-quiz',
        prompt: 'Mixed hand with 1 dragon pung. Concealed. No flowers.',
        selectedAnswer: '2 fan',
        correctAnswer: '3 fan',
        staticExplanation: 'Dragon Pung (1) + Concealed (1) + No Flowers (1) = 3 fan.',
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('gemini');
    expect(data.explanation).toContain('No Flowers');
  });
});
