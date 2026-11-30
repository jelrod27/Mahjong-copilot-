import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  isGeminiConfigured: vi.fn(),
  generateGeminiVisionJson: vi.fn(),
}));

vi.mock('@/lib/gemini', () => ({
  GEMINI_MODEL_BALANCED: 'gemini-4-hydrogen',
  isGeminiConfigured: mocks.isGeminiConfigured,
  generateGeminiVisionJson: mocks.generateGeminiVisionJson,
}));

import { POST } from '../route';
import { resetRateLimits } from '@/lib/apiRateLimit';

describe('POST /api/score-photo', () => {
  beforeEach(() => {
    mocks.isGeminiConfigured.mockReset();
    mocks.generateGeminiVisionJson.mockReset();
    resetRateLimits();
  });

  it('rejects missing or unsupported mime types with 400', async () => {
    const req = new Request('http://localhost/api/score-photo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: 'AAAA', mimeType: 'image/svg+xml' }),
    });
    expect((await POST(req)).status).toBe(400);
  });

  it('rejects oversized bodies with 413 before JSON parsing', async () => {
    const huge = 'x'.repeat(7_600_000);
    const req = new Request('http://localhost/api/score-photo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: `{"unused":"${huge}"}`,
    });
    expect((await POST(req)).status).toBe(413);
  });

  it('returns offline guidance when Gemini is unconfigured', async () => {
    mocks.isGeminiConfigured.mockReturnValue(false);
    const req = new Request('http://localhost/api/score-photo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: 'data:image/jpeg;base64,AAAA', mimeType: 'image/jpeg' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('offline');
    expect(data.handTileIds).toEqual([]);
  });

  it('sanitizes tiles detected by Gemini vision and separates bonus tiles', async () => {
    mocks.isGeminiConfigured.mockReturnValue(true);
    mocks.generateGeminiVisionJson.mockResolvedValue({
      tiles: ['bamboo_1', 'bamboo_2', 'bamboo_3', 'flower_Plum', 'bogus_tile'],
      confidence: 'high',
      notes: 'All tiles crisp and readable.',
    });

    const req = new Request('http://localhost/api/score-photo', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: 'AAAA', mimeType: 'image/png' }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('gemini');
    expect(data.handTileIds).toEqual(['bamboo_1', 'bamboo_2', 'bamboo_3']);
    expect(data.bonusTileIds).toEqual(['flower_Plum']);
    expect(data.confidence).toBe('high');
  });
});
