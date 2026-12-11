import { expect, test } from '@playwright/test';

for (const [width, artwork] of [[375, 'mobile'], [1280, 'night']] as const) {
  test(`search landing at ${width}px loads only the matching harbour scene`, async ({ page }) => {
    await page.setViewportSize({ width, height: 812 });
    const images = new Set<string>();
    page.on('request', request => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith('/harbour/') && path.endsWith('.png')) images.add(path);
    });
    await page.goto('/');
    await expect(page.locator('picture img')).toBeVisible();
    expect([...images]).toEqual([`/harbour/${artwork}.png`]);
    await page.getByRole('link', { name: 'How the Daily Hand works' }).click();
    await expect(page).toHaveURL(/\/daily$/);
    await page.getByText('Reveal the answer').click();
    await expect(page.getByText(/Discard the 9/)).toBeVisible();
    await expect(page.getByRole('link', { name: /Play today/ })).toHaveAttribute('href', '/play/game?daily=1');
  });
}

test('a mobile visitor can look up scores without playing a hand', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/reference');
  await page.getByRole('link', { name: 'Scoring calculator' }).click();
  await page.getByLabel('Final faan').selectOption('0');
  await expect(page.getByRole('status').filter({ hasText: /Base payment/ })).toContainText('32 points');
  await page.getByLabel('Final faan').selectOption('3');
  await expect(page.getByRole('status').filter({ hasText: /Base payment/ })).toContainText('384 points');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
