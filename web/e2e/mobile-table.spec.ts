import { expect, test, type Page } from '@playwright/test';
import { initializeMatch } from '../engine/matchManager';
import { applyAction } from '../engine/turnManager';
import { SAVE_VERSION } from '../lib/savedGameValidator';
import { openDailyHand, playDailyHandWithKeyboard, waitForActionablePhase } from './helpers/dailyHandKeyboard';

test.use({ reducedMotion: 'reduce', hasTouch: true, viewport: { width: 390, height: 844 } });

async function hideDevTools(page: Page) {
  // The development-only Next badge floats over the bottom-left tile.
  await page.addStyleTag({ content: 'nextjs-portal,.proto-switcher{display:none!important}' });
}

async function checkTable(page: Page) {
  const tiles = page.getByTestId('human-hand-tile').locator('button');
  await expect(tiles).toHaveCount(14);
  const boxes = await tiles.evaluateAll(buttons => buttons.map(button => {
    const { x, y, width, height } = button.getBoundingClientRect();
    return {
      top: y, width, height,
      visible: x >= 0 && y >= 0 && x + width <= innerWidth && y + height <= innerHeight,
      tappable: button.contains(document.elementFromPoint(x + width / 2, y + height / 2)),
    };
  }));
  expect(boxes.every(b => b.width >= 44 && b.height >= 44), JSON.stringify(boxes)).toBe(true);
  if (page.viewportSize()!.width < 700) {
    expect(boxes.filter(b => b.top === boxes[0].top)).toHaveLength(7);
    expect(boxes.filter(b => b.top === boxes[7].top)).toHaveLength(7);
  }
  expect(boxes.every(b => b.visible && b.tappable), JSON.stringify(boxes)).toBe(true);
  await expect(page.getByTestId('discard-tile-button')).toBeInViewport({ ratio: 1 });
  const pool = page.getByRole('group', { name: 'Discard pool' });
  expect((await pool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
}

test('solo keeps all tiles and the discard pool available through rotation', async ({ page }) => {
  await page.goto('/play/game?difficulty=easy');
  await expect(page.getByTestId('discard-tile-button')).toBeVisible();
  await hideDevTools(page);
  for (const [width, height] of [[320, 568], [375, 667], [390, 844], [480, 832], [500, 659], [568, 320], [640, 360], [700, 400], [844, 390], [1280, 600], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    await checkTable(page);
  }
  await page.setViewportSize({ width: 320, height: 568 });
  const tiles = page.getByTestId('human-hand-tile').locator('button');
  for (const button of await tiles.all()) {
    await button.tap();
    await expect(button).toHaveAccessibleName(/selected/);
    await expect(page.getByTestId('discard-tile-button')).toBeEnabled();
  }
  await page.getByTestId('discard-tile-button').tap();
  await expect(tiles).toHaveCount(13);
});

test('both Kong choices fit alongside the rack on a short screen', async ({ page }) => {
  const match = initializeMatch({
    seed: 'two-quads-496853', mode: 'quick', difficulty: 'easy',
    playerNames: ['You', 'Yuki', 'Hana', 'Mei'], humanPlayerId: 'human-player',
  });
  const game = applyAction(match.currentHand!, match.humanPlayerId, { type: 'DRAW' });
  expect(game).not.toBeNull();
  const saved = { match: { ...match, currentHand: game }, game, version: SAVE_VERSION, savedAt: new Date().toISOString() };
  await page.addInitScript(save => localStorage.setItem('mahjong_match_in_progress', save), JSON.stringify(saved));
  await page.goto('/play/game');
  await hideDevTools(page);
  await page.getByRole('button', { name: 'Kong', exact: true }).tap();
  const picker = page.getByTestId('kong-selector');
  const second = picker.getByRole('button', { name: /Two Character/ });
  for (const [width, height] of [[320, 568], [568, 320], [844, 390]]) {
    await page.setViewportSize({ width, height });
    await expect(picker).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('human-hand-tile').last()).toBeInViewport({ ratio: 1 });
    expect((await page.getByRole('group', { name: 'Discard pool' }).boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
  await second.tap();
  await expect(picker).toBeHidden();
  await expect(page.getByTestId('human-hand-tile')).toHaveCount(11);
  await expect(page.getByRole('button', { name: 'Kong', exact: true })).toBeFocused();
  // The replacement draw leaves one exposed Kong and another available.
  // Keep the pool and coach accessible even with both sets of controls.
  for (const [width, height] of [[568, 320], [500, 320], [768, 660]]) {
    await page.setViewportSize({ width, height });
    const pool = page.getByRole('group', { name: 'Discard pool' });
    await expect.poll(async () => (await pool.boundingBox())?.height ?? 0, { timeout: 3000 }).toBeGreaterThanOrEqual(44);
    await expect(page.getByTestId('human-hand-tile').last()).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole('button', { name: 'Kong', exact: true })).toBeInViewport({ ratio: 1 });
    if (height === 320) {
      const coach = page.getByRole('button', { name: /Coach tools/ });
      await coach.tap({ timeout: 3000 });
      await expect(coach).toHaveAttribute('aria-expanded', 'true');
      await coach.tap();
    }
  }
});

test('practice keeps the full rack visible, waits for input and exits to practice', async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    localStorage.setItem('match_roster_counter', '1');
    localStorage.setItem('npc_roster', 'default');
  });
  await page.goto('/practice');
  await page.getByRole('button', { name: /Play with Hints/ }).tap();
  await expect(page).toHaveURL(/\/play\/game\/practice$/);
  await expect(page.getByTestId('discard-tile-button')).toBeVisible();
  await hideDevTools(page);
  expect(await page.evaluate(() => localStorage.getItem('match_roster_counter'))).toBe('1');
  await page.clock.fastForward(35_000);
  await expect(page.getByText('No discards yet')).toBeVisible();
  await checkTable(page);
  await expect(page.getByRole('progressbar', { name: 'Time to discard' })).toHaveCount(0);
  await page.getByRole('button', { name: /Coach tools/ }).tap();
  await expect(page.getByTestId('mobile-coach-drawer').getByText('Lower-risk discards in hand')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /Ask Uncle Gam why/ })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: /Coach tools/ })).toBeFocused();
  await page.getByRole('button', { name: /Hide Beginner Assist/ }).tap();
  await page.getByRole('button', { name: /Coach tools/ }).tap();
  await expect(page.getByText('Lower-risk discards in hand')).toHaveCount(0);
  await page.keyboard.press('Escape');
  await checkTable(page);
  page.once('dialog', dialog => dialog.accept());
  await page.getByRole('button', { name: /Leave.*practice/i }).tap();
  await expect(page.getByRole('button', { name: /Play with Hints/ })).toBeVisible();
});

test('the same coaching answer survives closing and reopening the drawer', async ({ page }) => {
  let requests = 0;
  await page.route('**/api/coach', route => {
    requests++;
    return route.fulfill({ json: {
      source: 'offline', headline: 'Watch the discards',
      explanation: 'Look for the matching tiles.', nextTip: 'Keep a pair.',
    } });
  });
  await page.goto('/play/game/practice');
  const tools = page.getByRole('button', { name: /Coach tools/ });
  await tools.tap();
  await expect(page.getByRole('status').and(page.getByTestId('game-action-announcement'))).toHaveCount(1);
  await page.getByRole('button', { name: /Ask Uncle Gam why/ }).tap();
  const answer = page.getByText('Look for the matching tiles.');
  await expect(answer).toBeVisible();
  await tools.tap();
  await expect(answer).toBeHidden();
  await tools.tap();
  await expect(answer).toBeVisible();
  expect(requests).toBe(1);
});

test('the solo discard clock follows Settings when starting and resuming', async ({ page }) => {
  const timer = page.getByRole('progressbar', { name: 'Time to discard' });
  await page.goto('/settings');
  const thirty = page.getByRole('button', { name: '30s', exact: true });
  await thirty.tap();
  await expect(thirty).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/play/game?difficulty=easy');
  await expect(timer).toHaveAttribute('aria-valuemax', '30');
  await page.goto('/settings');
  const unlimited = page.getByRole('button', { name: 'No limit', exact: true });
  await unlimited.tap();
  await expect(unlimited).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/play');
  await page.getByRole('button', { name: 'Resume saved game' }).tap();
  await expect(page.getByTestId('discard-tile-button')).toBeVisible();
  await expect(timer).toHaveCount(0);
});

test('a claim keeps its source, controls and rack visible on a short screen', async ({ page }) => {
  await openDailyHand(page);
  await hideDevTools(page);
  for (let turn = 0; turn < 12; turn++) {
    const phase = await waitForActionablePhase(page);
    if (phase === 'claim' || phase === 'chow') break;
    await playDailyHandWithKeyboard(page, { maxTurns: 1 });
  }
  const pass = page.getByTestId(/^(claim|chow)-pass-button$/);
  await expect(pass).toBeVisible();
  for (const [width, height] of [[375, 667], [844, 390], [568, 320]]) {
    await page.setViewportSize({ width, height });
    await expect(pass).toBeInViewport({ ratio: 1 });
    const banner = page.getByTestId('game-phase-banner');
    await expect(banner).toContainText(/Claims open.* · /);
    await expect(banner).toBeInViewport({ ratio: 1 });
    await expect(page.locator('[data-latest] .mahjong-tile-face')).toBeInViewport({ ratio: 1 });
    await expect(page.getByTestId('human-hand-tile').last()).toBeInViewport({ ratio: 1 });
    const pool = page.getByRole('group', { name: 'Discard pool' });
    expect((await pool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  }
});

test('a full discard pool keeps the latest face and all three hand counts readable through rotation', async ({ page }) => {
  const match = initializeMatch({
    seed: 'readable-discards', mode: 'quick', difficulty: 'easy',
    playerNames: ['You', 'Yuki', 'Hana', 'Mei'], humanPlayerId: 'human-player',
  });
  // Resume a real late hand, with all four seats represented and a scrollable pool.
  function advance(...args: Parameters<typeof applyAction>) {
    const next = applyAction(...args);
    if (!next) throw new Error(`Rejected ${args[2].type} for ${args[1]} after ${args[0].discardPile.length} discards`);
    return next;
  }
  let game = match.currentHand!;
  for (let i = 0; i < 48; i++) {
    const player = game.players[game.currentPlayerIndex];
    game = advance(game, player.id, { type: 'DRAW' });
    game = advance(game, player.id, { type: 'DISCARD', tile: game.lastDrawnTile! });
    while (game.turnPhase === 'claim') {
      const responder = game.claimablePlayers.find(id => !game.passedPlayers.includes(id))!;
      game = advance(game, responder, { type: 'PASS' });
    }
  }
  game = advance(game, match.humanPlayerId, { type: 'DRAW' });
  const saved = { match: { ...match, currentHand: game }, game, version: SAVE_VERSION, savedAt: new Date().toISOString() };
  await page.addInitScript(save => localStorage.setItem('mahjong_match_in_progress', save), JSON.stringify(saved));
  await page.goto('/play/game');
  await hideDevTools(page);
  const pool = page.getByRole('group', { name: 'Discard pool' });
  const faces = pool.locator('.mahjong-tile-face');
  await expect(faces).toHaveCount(48);
  const latest = pool.locator(`[data-flight-tile="${game.discardPile.at(-1)!.id}"] .mahjong-tile-face`);
  const counts = page.getByTestId('opponent-tile-count').filter({ visible: true });
  for (const [width, height] of [[390, 844], [568, 320], [320, 568], [844, 390], [375, 667]]) {
    await page.setViewportSize({ width, height });
    await expect(latest).toBeInViewport({ ratio: 1, timeout: 3000 });
    if (width === 390) {
      // This deal fits six rows of four faces per side.
      await expect.poll(() => pool.evaluate(el => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
    }
    expect((await latest.boundingBox())!.width).toBeGreaterThanOrEqual(36);
    const rank = page.getByTestId('human-hand-tile').locator('.mahjong-tile-numeral').first();
    expect(await rank.evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(14);
    await expect(counts).toHaveCount(3);
    for (const count of await counts.all()) {
      await expect(count).toBeInViewport({ ratio: 1 });
      await expect(count).toContainText(/13.*tiles/);
      expect(await count.locator('strong').evaluate(el => parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
    }
    await checkTable(page);
    expect(await pool.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
  }
});
