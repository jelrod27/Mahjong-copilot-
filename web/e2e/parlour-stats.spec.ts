import { expect, test, type Page } from '@playwright/test';

const FLOOR_SAVE_KEY = 'mahjong_match_in_progress:parlour-1';
const STATS_KEY = '16bit-mahjong-stats';

async function finishFloorOne(page: Page, won: boolean) {
  await page.goto('/play/game?floor=1');
  await expect(page.getByRole('button', { name: 'Sit down' })).toBeVisible();
  await expect.poll(() => page.evaluate(key => localStorage.getItem(key), FLOOR_SAVE_KEY)).not.toBeNull();

  // Seed the final hand of the East round from a real game save.
  const finalHandSave = await page.evaluate(({ key, won }) => {
    const saved = JSON.parse(localStorage.getItem(key)!);
    saved.match = {
      ...saved.match,
      handNumber: 4,
      totalHandsPlayed: 3,
      currentDealerIndex: 3,
      initialDealerHasRotated: true,
      playerScores: won ? [700, 300, 500, 500] : [300, 700, 500, 500],
    };
    saved.game = { ...saved.game, phase: 'finished', winnerId: 'ai_1' };
    const raw = JSON.stringify(saved);
    localStorage.setItem(key, raw);
    return raw;
  }, { key: FLOOR_SAVE_KEY, won });
  await page.reload();
  return finalHandSave;
}

test('leaving a completed Parlour match records it once without opening the standings', async ({ page }) => {
  const finalHandSave = await finishFloorOne(page, false);
  const readGames = () => page.evaluate(key => JSON.parse(localStorage.getItem(key) ?? '{}').gamesPlayed, STATS_KEY);
  await page.getByRole('button', { name: 'Back to the Parlour' }).click();
  await expect(page).toHaveURL(/\/parlour$/);
  expect(await readGames()).toBe(1);

  // A stale save of the same final hand must not count the match a second time.
  await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key: FLOOR_SAVE_KEY, raw: finalHandSave });
  await page.goto('/play/game?floor=1');
  await page.getByRole('button', { name: 'Back to the Parlour' }).click();
  expect(await readGames()).toBe(1);
});

for (const [action, floor] of [['Challenge again', 1], ['Play again', 1], ['Climb to floor 2', 2]] as const) {
  test(`${action} opens a fresh Parlour match without reloading the page`, async ({ page }) => {
    await finishFloorOne(page, action !== 'Challenge again');
    if (action === 'Play again') await page.getByRole('button', { name: 'See the table' }).click();
    const loadedAt = await page.evaluate(() => performance.timeOrigin);
    await page.getByRole('button', { name: action, exact: true }).click();

    await expect(page.getByRole('button', { name: 'Sit down' })).toBeVisible();
    await expect(page).toHaveURL(`/play/game?floor=${floor}`);
    expect(await page.evaluate(() => performance.timeOrigin)).toBe(loadedAt);
  });
}
