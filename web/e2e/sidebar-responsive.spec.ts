import { test, expect } from '@playwright/test';

const widths = [
  { name: 'lg-low', width: 1024, height: 768 },
  { name: 'lg-high', width: 1279, height: 800 },
  { name: 'xl', width: 1440, height: 900 },
  { name: 'xl-wide', width: 1920, height: 1080 },
];

test.describe('Sidebar responsive behavior', () => {
  for (const v of widths) {
    test(`@ ${v.name} (${v.width}px)`, async ({ page }) => {
      await page.setViewportSize({ width: v.width, height: v.height });
      await page.goto('/', { waitUntil: 'networkidle' });

      // Wait for client hydration to settle the viewport-aware sidebar state.
      const sidebar = page.locator('[data-slot="sidebar"][data-state]').first();
      const expectedState = v.width >= 1280 ? 'expanded' : 'collapsed';
      await expect(sidebar).toHaveAttribute('data-state', expectedState);

      // Capture screenshot AFTER hydration so it reflects what users actually see.
      await page.screenshot({ path: `test-results/sidebar-${v.name}.png`, fullPage: false });

      if (v.width >= 1280) {
        await expect(sidebar.getByRole('link', { name: 'Learn' })).toBeVisible();
      }
    });
  }
});

test('Learn uses the desktop sidebar and allows toggling when cookies are blocked', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.addInitScript(() => {
    Object.defineProperty(document, 'cookie', {
      get() { throw new DOMException('Cookie reads blocked', 'SecurityError'); },
      set() { throw new DOMException('Cookie writes blocked', 'SecurityError'); },
    });
  });

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/learn', { waitUntil: 'networkidle' });
  expect(errors).toEqual([]);
  const sidebar = page.locator('[data-slot="sidebar"]');
  await expect(sidebar).toHaveAttribute('data-state', 'expanded');
  await page.keyboard.press('Control+b');
  await expect(sidebar).toHaveAttribute('data-state', 'collapsed');
  await sidebar.getByRole('link', { name: 'Settings' }).click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(sidebar).toHaveAttribute('data-state', 'collapsed');
  expect(errors).toEqual([]);
});
