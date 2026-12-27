import { expect, test } from '@playwright/test';

for (const [width, preference] of [[1440], [1152, true], [1440, false], [1152]] as const) {
  test(`Settings stays under the pointer at ${width}px with sidebar ${preference ?? 'auto'}`, async ({ page, baseURL }) => {
    await page.setViewportSize({ width, height: 900 });
    if (preference !== undefined) {
      await page.context().addCookies([{ name: 'sidebar_state', value: String(preference), url: baseURL! }]);
    }

    // Hold hydration until the pointer is down on the server-rendered link.
    let release!: () => void;
    const scripts = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/_next/static/**/*.js*', async route => {
      await scripts;
      await route.continue();
    });
    await page.goto('/play', { waitUntil: 'commit' });
    const settings = page.getByRole('link', { name: 'Settings', exact: true });
    await settings.waitFor();
    await page.evaluate(() => document.fonts.ready);
    await settings.hover();
    const before = await settings.boundingBox();
    await page.mouse.down();
    release();
    await page.waitForLoadState('networkidle');
    expect(await settings.boundingBox()).toEqual(before);
    await page.mouse.up();
    await expect(page).toHaveURL(/\/settings$/);
  });
}
