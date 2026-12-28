import { test, expect } from '@playwright/test';

const MATCH_STORAGE_KEY = 'mahjong_match_in_progress';

test.describe('Home', () => {
  test('shows the hero pitch and exactly one primary CTA', async ({ page }) => {
    await page.goto('/');

    await expect(
      page.getByRole('main').getByRole('heading', { name: /16-bit mahjong/i })
    ).toBeVisible();
    await expect(page.getByText(/three computer rivals/i)).toBeVisible();
    await expect(page.getByRole('link', { name: /local progress/i })).toBeVisible();
    await expect(page.getByRole('main').getByRole('link', { name: /lessons across/i })).toBeVisible();

    await expect(page.getByTestId('home-primary-cta')).toHaveCount(1);
  });

  test('first-run visitor sees "Play now"', async ({ page }) => {
    await page.addInitScript(() => window.localStorage.clear());
    await page.goto('/');

    await expect(page.getByTestId('home-primary-cta')).toHaveText('Play now');
  });

  test('an empty save never offers a dead resume link', async ({ page }) => {
    await page.addInitScript((key) => {
      window.localStorage.setItem(key, JSON.stringify({
        match: null,
        game: null,
        savedAt: new Date().toISOString(),
        version: 1,
      }));
    }, MATCH_STORAGE_KEY);
    await page.goto('/');

    await expect(page.getByTestId('home-primary-cta')).toHaveAttribute('href', '/play/game?table=guided');
  });

  test('mobile layout still exposes core navigation', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    await expect(page.getByRole('navigation').getByRole('link', { name: 'Learn' })).toBeVisible();
    await expect(page.getByRole('navigation').getByRole('link', { name: 'Play' })).toBeVisible();
  });
});

test('a real saved match can be resumed directly from Home', async ({ page }) => {
  await page.goto('/play');
  await page.getByTestId('start-game-button').click();
  await expect(page.getByTestId('game-board-root')).toBeVisible();
  await page.goto('/');
  await expect(page.getByTestId('home-primary-cta')).toHaveText('Resume your match');
  await expect(page.getByTestId('home-primary-cta')).toHaveAttribute('href', '/play/game');
});

test('Paper Club teaches suit and sequence before opening a guided hand', async ({ page }) => {
  await page.goto('/learn');
  await page.getByRole('button', { name: 'Four Bamboo' }).click();
  await expect(page.getByText(/different suit/)).toBeVisible();
  await page.getByRole('button', { name: 'Four Dots' }).click();
  await expect(page.getByText(/Exactly. Three/)).toBeVisible();
  await expect(page.getByRole('link', { name: /Play a guided hand/ })).toHaveAttribute('href', '/play/game?table=guided');
});
