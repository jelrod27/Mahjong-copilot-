import { expect, test } from '@playwright/test';

for (const [width, action] of [[390, 'Training table'], [1280, 'Start game']] as const) {
  test(`${action} stays under the pointer when Resume appears at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/play/game?difficulty=easy');
    await page.waitForFunction(() => localStorage.getItem('mahjong_match_in_progress'));

    // Start the click on the server-rendered page, before the save is read.
    let release!: () => void;
    const scripts = new Promise<void>(resolve => { release = resolve; });
    await page.route('**/_next/static/**/*.js*', async route => {
      await scripts;
      await route.continue();
    });
    await page.goto('/play', { waitUntil: 'commit' });
    const button = page.getByRole('button', { name: action, exact: true });
    await button.waitFor();
    await page.evaluate(() => document.fonts.ready);
    await button.hover();
    const top = await button.evaluate((el: HTMLElement) => el.offsetTop);
    await page.mouse.down();
    release();
    await expect(page.getByRole('button', { name: 'Resume saved game' })).toBeVisible();
    expect.soft(await button.evaluate((el: HTMLElement) => el.offsetTop)).toBe(top);
    await page.mouse.up();

    await expect(page.getByRole('dialog', { name: /replace.*saved match/i })).toBeVisible();
  });
}
