import { test, expect, type Page } from '@playwright/test';

const path = '/multiplayer/lobby';

async function create(page: Page) {
  await page.goto(path);
  await page.getByLabel('Nickname').fill('River');
  await page.getByRole('button', { name: 'Create private room' }).click();
  await expect(page).toHaveURL(/\/multiplayer\/game\/[A-Z0-9]{8}$/);
  await expect(page.getByRole('button', { name: /Deal now/ })).toBeVisible();
}

test('legacy links lead to a guest lobby and invalid invites are explained', async ({ page }) => {
  for (const legacy of ['/play/lobby', '/play/multiplayer']) {
    await page.goto(legacy);
    await expect(page).toHaveURL(path);
    await expect(page.getByRole('heading', { name: 'Play with friends' })).toBeVisible();
  }
  await page.goto('/multiplayer/game/invalid');
  await expect(page.getByText('Check the invite.')).toBeVisible();
});

test('private invite, two humans and two NPCs, discard and restore a seat', async ({ page, browser }) => {
  const guest = await browser.newPage({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
  try {
    await create(page);
    await page.getByRole('button', { name: 'Favorite room' }).click();
    await guest.goto(page.url());
    await guest.getByLabel('Nickname').fill('Sky');
    await guest.getByRole('button', { name: 'Join room' }).click();
    for (const person of [page, guest]) {
      await expect(person.getByRole('list', { name: 'Seat list' })).toContainText('Sky');
      await expect(person.getByRole('list', { name: 'Seat list' })).toContainText('River');
      await expect(person.getByText(/Two NPCs/)).toBeVisible();
    }
    await expect(guest.getByRole('button', { name: /Deal now/ })).toHaveCount(0);
    await page.getByRole('button', { name: /Deal now/ }).click();
    await expect(page.getByTestId('human-hand-tile')).toHaveCount(14);
    await expect(guest.getByTestId('human-hand-tile')).toHaveCount(13);
    await expect(guest.getByText('Sky (you)')).toBeVisible();
    const counts = guest.getByTestId('opponent-tile-count');
    await expect(counts).toHaveText([/14.*tiles/, /13.*tiles/, /13.*tiles/]);
    expect(await guest.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.getByTestId('human-hand-tile').first().getByRole('button').click();
    await page.getByRole('button', { name: /^Discard/ }).click();
    await expect(page.getByText('Choose a discard')).toHaveCount(0);
    await expect(counts.first()).toHaveText(/13.*tiles/);

    const latest = guest.getByRole('group', { name: 'Discard pool' }).locator('[data-latest] .mahjong-tile-face');
    for (const width of [568, 480]) {
      await guest.setViewportSize({ width, height: 320 });
      await expect(latest).toBeInViewport({ ratio: 1 });
      await expect.poll(async () => (await latest.boundingBox())?.width ?? 0).toBeGreaterThanOrEqual(36);
      await expect(guest.getByTestId('human-hand-tile').last()).toBeInViewport({ ratio: 1 });
      for (const count of await counts.all()) await expect(count).toBeInViewport({ ratio: 1 });
    }
    await page.reload();
    await expect(page.getByText('River (you)')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Favorite room' })).toHaveAttribute('aria-pressed', 'true');
  } finally {
    await guest.close();
  }
});

test.describe('mobile table', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, reducedMotion: 'reduce' });

  test('a dealt room keeps every opponent count, the pool and the rack in view on rotation', async ({ page }) => {
    await create(page);
    await page.getByRole('button', { name: /Deal now/ }).click();
    const tiles = page.getByTestId('human-hand-tile').getByRole('button');
    await expect(tiles).toHaveCount(14);
    const counts = page.getByTestId('opponent-tile-count');
    await expect(counts).toHaveCount(3);
    await page.addStyleTag({ content: 'nextjs-portal { display: none !important; }' });
    await tiles.last().tap();
    for (const [width, height] of [[320, 568], [320, 420], [390, 844], [480, 320], [568, 320], [844, 390]]) {
      await page.setViewportSize({ width, height });
      for (const count of await counts.all()) {
        await expect(count).toBeInViewport({ ratio: 1 });
      }
      const pool = page.getByRole('group', { name: 'Discard pool' });
      expect((await pool.boundingBox())!.height).toBeGreaterThanOrEqual(62);
      await expect(page.getByRole('button', { name: /^Discard/ })).toBeInViewport({ ratio: 1 });
      expect(await tiles.evaluateAll(buttons => buttons.every(button => {
        const box = button.getBoundingClientRect();
        return box.width >= 44 && box.height >= 44 && box.x >= 0 && box.y >= 0 &&
          box.right <= innerWidth && box.bottom <= innerHeight &&
          button.contains(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2));
      }))).toBe(true);
    }
  });
});

test('a host can lock the room and guests joining mid-hand wait for the next deal', async ({ page, browser }) => {
  const guest = await browser.newPage();
  try {
    await create(page);
    await page.getByText('Reactions & room controls').click();
    await page.getByRole('button', { name: 'Lock room' }).click();
    await expect(page.getByRole('button', { name: 'Unlock room' })).toBeVisible();
    await guest.goto(page.url());
    await guest.getByLabel('Nickname').fill('Sea');
    await guest.getByRole('button', { name: 'Join room' }).click();
    await expect(guest.getByText(/host locked/)).toBeVisible();
    await page.getByRole('button', { name: 'Unlock room' }).click();
    await page.getByRole('button', { name: /Deal now/ }).click();
    await expect(page.getByTestId('human-hand-tile')).toHaveCount(14);
    await guest.getByRole('button', { name: 'Join room' }).click();
    await expect(guest.getByText('Your seat is reserved.')).toBeVisible();
    await expect(guest.getByTestId('human-hand-tile')).toHaveCount(0);
  } finally {
    await guest.close();
  }
});

test('casual matching deals with NPCs even with one guest', async ({ page }) => {
  await page.goto(path + '?mode=casual');
  await page.getByRole('button', { name: 'Find a match' }).click();
  await expect(page.getByText(/Casual room/)).toBeVisible();
  const firstUrl = page.url();
  // The same seat label appears both in the lobby and on the dealt table.
  const seat = await page.getByText(/\(you\)$/).innerText();
  const secondTab = await page.context().newPage();
  await secondTab.goto(firstUrl);
  await expect(secondTab.getByText(seat, { exact: true })).toBeVisible();
  await expect(secondTab).toHaveURL(firstUrl);
  await secondTab.close();
  await expect(page.getByTestId('human-hand-tile').first()).toBeVisible({ timeout: 25_000 });
});

test('Club Cup hosts can schedule a repeat meeting and deal a tournament', async ({ page }) => {
  await create(page);
  await page.getByText('Plan a weekly Mahjong night').click();
  await page.getByLabel('First meeting').fill('2027-02-10T18:00');
  const href = await page.getByRole('link', { name: /Download weekly/ }).getAttribute('href');
  expect(decodeURIComponent(href!)).toContain('RRULE:FREQ=WEEKLY');
  expect(decodeURIComponent(href!)).toContain(page.url());
  await page.getByRole('button', { name: /four-hand Club Cup/ }).click();
  await expect(page.getByText(/Cup 1\/4/)).toBeVisible();
  await expect(page.getByTestId('human-hand-tile')).toHaveCount(14);
});
