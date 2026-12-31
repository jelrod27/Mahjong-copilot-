import { test, expect, type Page } from '@playwright/test';

test.use({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });

async function openTable(page: Page, path: string) {
  await page.goto(path);
  await expect(page.getByTestId('discard-tile-button')).toBeVisible();
  await page.addStyleTag({ content: 'nextjs-portal,.proto-switcher{display:none!important}' });
}

for (const [mode, path] of [
  ['guided', '/play/game?table=guided'],
  ['practice', '/play/game/practice'],
  ['solo', '/play/game?difficulty=easy'],
]) {
  test(`${mode} rack uses arrows and one Tab to confirm`, async ({ page }) => {
    await openTable(page, path);
    const tiles = page.getByTestId('human-hand-tile').getByRole('button');
    await expect(tiles).toHaveCount(14);
    await expect(page.locator('[data-testid="human-hand-tile"] button[tabindex="0"]')).toHaveCount(1);
    await tiles.first().focus();
    await page.keyboard.press('ArrowLeft');
    await expect(tiles.last()).toBeFocused();
    await page.keyboard.press('Home');
    await expect(tiles.first()).toBeFocused();
    await page.keyboard.press('End');
    await expect(tiles.last()).toBeFocused();
    await expect(page.getByTestId('discard-tile-button')).toBeDisabled();
    await page.keyboard.press('Home');
    for (let i = 0; i < 14; i++) {
      await expect(tiles.nth(i)).toBeFocused();
      await page.keyboard.press('Space');
      await expect(tiles.nth(i)).toHaveAccessibleName(/selected/);
      await page.keyboard.press('Tab');
      await expect(page.getByTestId('discard-tile-button')).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(tiles.nth(i)).toBeFocused();
      await page.keyboard.press('ArrowRight');
      await expect(tiles.nth(i)).toHaveAccessibleName(/selected/);
    }
    await expect(tiles.first()).toBeFocused();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expect(tiles).toHaveCount(13);
  });
}

test('solo rechecks storage on exit and only promises a resume after a successful save', async ({ page }) => {
  await openTable(page, '/play/game?difficulty=easy');
  const leave = page.getByRole('button', { name: /Leave game/ });
  const messages: string[] = [];
  page.on('dialog', async dialog => {
    messages.push(dialog.message());
    if (messages.length === 1) await dialog.dismiss();
    else await dialog.accept();
  });
  const key = 'mahjong_match_in_progress';
  const seed = await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).game.seed, key);
  await page.evaluate(key => {
    sessionStorage.setItem('simulate-full', '1');
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (slot, value) {
      if (slot === key && sessionStorage.getItem('simulate-full')) {
        throw new DOMException('Storage full', 'QuotaExceededError');
      }
      original.call(this, slot, value);
    };
  }, key);
  await leave.click();
  await expect(leave).toBeVisible();
  expect(messages[0]).toMatch(/couldn.t save/i);
  await page.evaluate(() => sessionStorage.removeItem('simulate-full'));
  await leave.click();
  expect(messages[1]).toMatch(/saved on this device/i);
  await page.getByRole('button', { name: 'Resume saved game' }).click();
  await expect(page.getByTestId('human-hand-tile')).toHaveCount(14);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).game.seed, key)).toBe(seed);
});

test('guided exit asks before losing a played hand', async ({ page }) => {
  await openTable(page, '/play/game?table=guided');
  const exit = page.getByRole('link', { name: /Play menu/ });
  await page.getByTestId('human-hand-tile').first().getByRole('button').click();
  await page.getByTestId('discard-tile-button').click();
  await expect(page.getByTestId('human-hand-tile')).toHaveCount(13);
  let message = '';
  page.once('dialog', async dialog => {
    message = dialog.message();
    await dialog.dismiss();
  });
  await exit.click();
  expect(message).toMatch(/can't resume/i);
  await expect(page.getByTestId('game-board-root')).toBeVisible();
});

test('a guided hint and its confirmation stay together through rotation', async ({ page }) => {
  await openTable(page, '/play/game?table=guided');
  await page.getByRole('button', { name: 'Ask Copilot' }).click();
  const pick = page.getByRole('button', { name: /suggested discard/ });
  await pick.click();
  const hint = page.getByRole('status').filter({ hasText: /^Discard / });
  const discard = page.getByTestId('discard-tile-button');
  // The tile button can use a printed numeral for voice control. The
  // confirmation and the hint both use the full spoken tile name.
  await expect(discard).toBeEnabled();
  const tile = (await discard.innerText()).replace(/^Discard\s+/i, '');
  await expect(hint).toContainText(`Discard ${tile}.`);
  for (const [width, height] of [[320, 568], [568, 320], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await expect(pick).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('discard-tile-button')).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('status').filter({ hasText: /^Discard / })).toBeInViewport({ ratio: 1 });
  }
});

test('leaving an untouched guided hand needs no warning', async ({ page }) => {
  await openTable(page, '/play/game?table=guided');
  let warned = false;
  page.on('dialog', async dialog => {
    warned = true;
    await dialog.accept();
  });
  await page.getByRole('link', { name: /Play menu/ }).click();
  await expect(page).toHaveURL(/\/play$/);
  expect(warned).toBe(false);
});
