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

describe('POST /api/npc-commentary', () => {
  beforeEach(() => {
    mocks.isGeminiConfigured.mockReset();
    mocks.generateGeminiJson.mockReset();
    resetRateLimits();
  });

  it('rejects unknown or inherited property npcId with 400', async () => {
    const req = new Request('http://localhost/api/npc-commentary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ npcId: 'unknown', kind: 'winMatch' }),
    });
    expect((await POST(req)).status).toBe(400);

    const inherited = new Request('http://localhost/api/npc-commentary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ npcId: 'constructor', kind: 'winMatch' }),
    });
    expect((await POST(inherited)).status).toBe(400);
  });

  it('falls back to static dialogue when Gemini returns non-string fields', async () => {
    mocks.isGeminiConfigured.mockReturnValue(true);
    mocks.generateGeminiJson.mockResolvedValue({ line: 123, gamLine: null });

    const req = new Request('http://localhost/api/npc-commentary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ npcId: 'mei', kind: 'winMatch', floorNumber: 1 }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('static');
    expect(data.line.length).toBeGreaterThan(0);
  });

  it('returns static dialogue when Gemini is not configured', async () => {
    mocks.isGeminiConfigured.mockReturnValue(false);

    const req = new Request('http://localhost/api/npc-commentary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ npcId: 'mei', kind: 'winMatch', floorNumber: 1 }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('static');
    expect(data.line.length).toBeGreaterThan(0);
    expect(data.gamLine).toBeTruthy();
  });

  it('returns dynamic Gemini dialogue for post-match encounters', async () => {
    mocks.isGeminiConfigured.mockReturnValue(true);
    mocks.generateGeminiJson.mockResolvedValue({
      line: 'Whoa, you read my discards right off the table!',
      gamLine: 'Clean match — the second floor is waiting.',
    });

    const req = new Request('http://localhost/api/npc-commentary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        npcId: 'mei',
        kind: 'winMatch',
        floorNumber: 1,
        floorName: 'Ground Floor',
        playerScore: 420,
        rivalScore: 180,
      }),
    });
    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.source).toBe('gemini');
    expect(data.line).toContain('read my discards');
    expect(data.gamLine).toContain('second floor');
  });
});
