import { expect, test } from '@playwright/test';

test('reloading Settings with music muted restores the controls without a hydration error', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /hydrat|#418/i.test(message.text())) errors.push(message.text());
  });
  const music = page.getByRole('checkbox', { name: /Parlour music/ });
  const volume = page.getByRole('slider', { name: /Music volume/ });
  await page.goto('/settings');
  await music.uncheck();
  await expect(volume).toBeHidden();
  await page.reload();
  await expect(music).not.toBeChecked();
  await expect(volume).toBeHidden();
  await music.check();
  await expect(volume).toBeVisible();
  expect(errors).toEqual([]);
});
