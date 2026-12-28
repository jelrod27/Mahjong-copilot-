import { test, expect } from '@playwright/test';
import { expectGameBoardReady } from './helpers/gameBoard';

/** iPhone SE viewport */
const MOBILE_VIEWPORT = { width: 375, height: 667 };

test.describe('Mobile viewport tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize(MOBILE_VIEWPORT);
  });

  test('play page: first game and training are in view before customizing', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto('/play');

    await expect(page.getByRole('heading', { name: 'HONG KONG MAHJONG' })).toBeVisible();
    await expect(page.getByTestId('start-game-button')).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('training-table-button')).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: /EASY/i })).toBeHidden();

    await page.getByText('Customize game', { exact: true }).click();
    await expect(page.getByRole('button', { name: /EASY/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /MEDIUM/i })).toBeVisible();
    await expect(page.getByRole('button', { name: /HARD/i })).toBeVisible();
  });

  test('game board renders at mobile size', async ({ page }) => {
    await page.goto('/play/game?difficulty=easy');
    await expectGameBoardReady(page);

    // Game board root should be visible and not overflowing
    const boardRoot = page.getByTestId('game-board-root');
    const box = await boardRoot.boundingBox();
    expect(box).not.toBeNull();
    expect(box!.width).toBeLessThanOrEqual(MOBILE_VIEWPORT.width + 1);
  });

  test('game page has no horizontal overflow at mobile size', async ({ page }) => {
    await page.goto('/play/game?difficulty=easy');
    await expectGameBoardReady(page);

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    expect(overflow).toBe(false);
  });

  test('tiles are visible and tappable at mobile size', async ({ page }) => {
    await page.goto('/play/game?difficulty=easy');
    await expectGameBoardReady(page);

    const discardBtn = page.getByTestId('discard-tile-button');
    await discardBtn.waitFor({ state: 'visible', timeout: 60_000 });

    const tiles = page.locator('[data-testid="human-hand-tile"]');
    const count = await tiles.count();
    expect(count).toBeGreaterThan(0);

    await tiles.first().click();
    await expect(discardBtn).toBeEnabled();
  });

  test('reference page tabs work on mobile', async ({ page }) => {
    await page.goto('/reference');
    await expect(page.getByRole('heading', { name: 'Quick Reference' })).toBeVisible();

    for (const tab of ['Tiles', 'Scoring', 'Hands', 'Glossary']) {
      const tabBtn = page.getByRole('tab', { name: tab });
      await expect(tabBtn).toBeVisible();
      await tabBtn.click();
    }

    await expect(page.getByText(/\d+ terms/)).toBeVisible();
  });

  test('progress page layout does not overflow on mobile', async ({ page }) => {
    await page.goto('/progress');
    await expect(page.getByRole('heading', { name: 'YOUR PROGRESS' })).toBeVisible();

    const bodyWidth = await page.evaluate(() => document.body.scrollWidth);
    expect(bodyWidth).toBeLessThanOrEqual(MOBILE_VIEWPORT.width + 1);
  });
});
