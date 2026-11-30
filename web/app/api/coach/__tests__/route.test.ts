import { describe, it, expect, vi, beforeEach } from 'vitest';

const mocks = vi.hoisted(() => ({
  isGeminiConfigured: vi.fn(),
  generateGeminiJson: vi.fn(),
}));

vi.mock('@/lib/gemini', () => ({
  GEMINI_MODEL_BALANCED: 'gemini-4-hydrogen',
  isGeminiConfigured: mocks.isGeminiConfigured,
  generateGeminiJson: mocks.generateGeminiJson,
}));

import { POST } from '../route';
import { resetRateLimits } from '@/lib/apiRateLimit';
import type { HandReviewSummary } from '@/engine/reviewAnalyzer';

const SAMPLE_SUMMARY: HandReviewSummary = {
  outcome: 'lost',
  winnerName: 'Mei',
  isSelfDrawn: false,
  dealtIn: true,
  winningTileName: '5 Dot',
  seatWind: 'east',
  prevailingWind: 'east',
  playerHandTiles: ['1 Dot', '2 Dot', '3 Dot'],
  playerExposedMelds: [],
  playerDiscards: ['5 Dot'],
  flowerCount: 0,
  passedClaimCount: 1,
  totalTurns: 24,
  finalShanten: 1,
  scoring: null,
  deterministicInsights: [
    { type: 'mistake', message: 'Your discard of 5 Dot was claimed for the win. Watch for dangerous tiles!' },
  ],
};

describe('POST /api/coach', () => {
  beforeEach(() => {
    mocks.isGeminiConfigured.mockReset();
    mocks.generateGeminiJson.mockReset();
    resetRateLimits();
  });

  it('rejects invalid JSON and invalid mode with 400', async () => {
    const badJson = new Request('http://localhost/api/coach', {
      method: 'POST',
      body: '{not-json',
    });
    expect((await POST(badJson)).status).toBe(400);

    const badMode = new Request('http://localhost/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'unknown' }),
    });
    expect((await POST(badMode)).status).toBe(400);

    const incompleteSummary = new Request('http://localhost/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'post-hand', summary: { playerHandTiles: [] } }),
    });
    expect((await POST(incompleteSummary)).status).toBe(400);
  });

  it('returns deterministic offline fallback when Gemini is not configured', async () => {
    mocks.isGeminiConfigured.mockReturnValue(false);

    const req = new Request('http://localhost/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'post-hand', summary: SAMPLE_SUMMARY }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('offline');
    expect(data.headline).toMatch(/deal-in/i);
    expect(data.explanation).toContain('5 Dot');
  });

  it('returns Gemini structured coaching for post-hand and live-tip modes', async () => {
    mocks.isGeminiConfigured.mockReturnValue(true);
    mocks.generateGeminiJson.mockResolvedValue({
      headline: 'Safe discards beat middle tiles late',
      explanation: 'Mei already showed exposed melds, so 5 Dot was a prime waiting tile.',
      nextTip: 'Follow tiles already discarded in the pool when the wall gets short.',
    });

    const postReq = new Request('http://localhost/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'post-hand',
        summary: SAMPLE_SUMMARY,
        question: 'Why was 5 Dot risky?',
      }),
    });
    const postRes = await POST(postReq);
    expect(postRes.status).toBe(200);
    const postData = await postRes.json();
    expect(postData.source).toBe('gemini');
    expect(postData.headline).toBe('Safe discards beat middle tiles late');

    const liveReq = new Request('http://localhost/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'live-tip',
        adviceType: 'discard',
        tutorMessage: 'Discard East Wind — isolated honor tile.',
        handTiles: ['East Wind', '2 Bamboo', '3 Bamboo'],
      }),
    });
    const liveRes = await POST(liveReq);
    expect(liveRes.status).toBe(200);
    const liveData = await liveRes.json();
    expect(liveData.source).toBe('gemini');
  });

  it('falls back cleanly when Gemini returns null in live-tip mode', async () => {
    mocks.isGeminiConfigured.mockReturnValue(true);
    mocks.generateGeminiJson.mockResolvedValue(null);

    const req = new Request('http://localhost/api/coach', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'live-tip',
        adviceType: 'claim',
        tutorMessage: 'Claim Red Dragon for 1 fan.',
        handTiles: ['Red Dragon', 'Red Dragon'],
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('offline');
    expect(data.explanation).toBe('Claim Red Dragon for 1 fan.');
  });
});
