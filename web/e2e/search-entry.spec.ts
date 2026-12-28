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

for (const [width, sidebar] of [[375], [1280], [1280, false], [1152, true]] as const) {
  test(`Daily Hand stays under the pointer at ${width}px with sidebar ${sidebar ?? 'auto'}`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 812 });
    if (sidebar !== undefined) {
      await page.context().addCookies([{ name: 'sidebar_state', value: String(sidebar), url: baseURL! }]);
    }
    let resume!: () => void;
    const scripts = new Promise<void>(resolve => { resume = resolve; });
    await page.route('**/_next/static/**/*.js*', async route => {
      await scripts;
      await route.continue();
    });
    await page.goto('/', { waitUntil: 'commit' });
    const link = page.getByRole('link', { name: 'How the Daily Hand works' });
    await link.scrollIntoViewIfNeeded();
    await page.evaluate(() => document.fonts.ready);
    await link.hover();
    await page.mouse.down();
    resume();
    await expect(page.getByRole('link', { name: /^Daily Hand/ })).toBeVisible();
    await page.waitForLoadState('networkidle');
    await page.mouse.up();
    await expect(page).toHaveURL(/\/daily$/);
  });
}

test('a mobile visitor can look up scores without playing a hand', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/reference');
  await page.getByRole('link', { name: 'Scoring calculator' }).click();
  await page.getByLabel('Final faan').selectOption('0');
  const discard = page.getByRole('group', { name: 'Win on a discard' });
  const draw = page.getByRole('group', { name: 'Win on a self-draw' });
  await expect(discard.locator('strong')).toHaveText('32 points');
  await expect(discard).toContainText('The discarder pays 16. The other two pay 8 each.');
  await expect(draw).toContainText('A self-draw earns at least one faan');
  await page.getByLabel('Final faan').selectOption('3');
  await expect(discard.locator('strong')).toHaveText('256 points');
  await expect(discard).toContainText('The discarder pays 128. The other two pay 64 each.');
  await expect(draw.locator('strong')).toHaveText('384 points');
  await expect(draw).toContainText('All three opponents pay 128 each.');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
});
