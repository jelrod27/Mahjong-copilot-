import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 } });

test.beforeEach(async ({ page }) => {
  // Undo only the seeded intro flag, preserving protected-preview cookies.
  await page.addInitScript(() => localStorage.removeItem('mahjong_play_onboarding_v1'));
});

test('a new visitor can take an untimed turn without setup', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: 'Play now' }).click();
  await expect(page).toHaveURL(/table=guided/);
  const rack = page.getByTestId('human-hand-tile');
  await expect(rack).toHaveCount(14);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('progressbar')).toHaveCount(0);
  await expect(page.getByTestId('boot-overlay')).toHaveCount(0);
  await page.getByRole('button', { name: 'Ask Copilot' }).click();
  await page.getByRole('button', { name: /suggested discard/ }).click();
  const discard = page.getByTestId('discard-tile-button');
  await expect(discard).toBeInViewport({ ratio: 1 });
  await discard.click();
  await expect(rack).toHaveCount(13);
  expect(await page.evaluate(() => localStorage.getItem('mahjong_match_in_progress'))).toBeNull();
});

test('reading the introduction cannot consume a turn', async ({ page }) => {
  await page.clock.install();
  await page.goto('/play/game');
  await expect(page.getByText('Step 1 of 3')).toBeVisible();
  await page.clock.fastForward(30_000);
  await expect(page.getByText('Step 1 of 3')).toBeVisible();
  const history = await page.evaluate(() =>
    JSON.parse(localStorage.getItem('mahjong_match_in_progress')!).game.turnHistory,
  );
  expect(history).toHaveLength(0);
  await page.getByRole('button', { name: 'Skip intro' }).click();
  await expect(page.getByTestId('human-hand-tile')).toHaveCount(14);
  await expect(page.getByRole('progressbar', { name: 'Time to discard' })).toBeVisible();
});
