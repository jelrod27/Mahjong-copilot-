import { test, expect } from '@playwright/test';

test('yesterday’s challenge never replaces a live Daily save', async ({ page }) => {
  await page.goto('/play/game?daily=1');
  const key = 'mahjong_match_in_progress:daily';
  const seed = () => page.evaluate(k => JSON.parse(localStorage.getItem(k) ?? 'null')?.game.seed, key);
  await expect.poll(seed).toMatch(/^daily-/);
  const current = await seed();
  await page.goto('/play/game?daily=1&date=2026-01-02&friend=win-3');
  await expect(page.getByText('Unscored replay · 2026-01-02')).toBeVisible();
  await expect(page.getByTestId('game-board-root')).toBeVisible();
  expect(await seed()).toBe(current);
  await expect(page.getByText(/Friend’s shared result/)).toHaveCount(0);
});
