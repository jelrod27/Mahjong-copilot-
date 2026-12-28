import { expect, type Page } from '@playwright/test';

export async function expectGameBoardReady(page: Page) {
  await expect(page.getByTestId('game-board-root')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByTestId('game-phase-banner')).toBeVisible({ timeout: 60_000 });
}
