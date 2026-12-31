import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, expect, test, type Page } from '@playwright/test';

async function startTable(page: Page, mode: 'solo' | 'multiplayer', { replaceSoloSave = false } = {}) {
  if (mode === 'solo') {
    if (replaceSoloSave) {
      // A direct game URL would resume the previous match.
      await page.goto('/play');
      await expect(page.getByRole('button', { name: 'Resume saved game' })).toBeVisible();
      await page.getByRole('button', { name: 'Start game', exact: true }).tap();
      await page.getByRole('button', { name: 'Replace saved match' }).tap();
      await page.waitForURL('**/play/game?*');
    } else {
      await page.goto('/play/game?difficulty=easy');
    }
    // The development-only prototype switcher sits on top of the HUD.
    await page.addStyleTag({ content: '.proto-switcher{display:none!important}' });
  } else {
    await page.goto('/multiplayer/lobby');
    await page.getByLabel('Nickname').fill('River');
    await page.getByRole('button', { name: 'Create private room' }).tap();
    await page.getByRole('button', { name: /Deal now/ }).tap();
  }
}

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

test.describe('music at the table', () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, reducedMotion: 'reduce' });

  test('raising the slider on a muted guided hand restores music, even from zero', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('music_enabled', 'false'));
    await page.goto('/play/game?table=guided');
    const trigger = page.getByRole('button', { name: 'Music controls, muted' });
    await trigger.tap();
    const volume = page.getByRole('slider', { name: 'Music volume' });
    await expect(volume).toHaveValue('0');
    await volume.tap();
    await expect(volume).toHaveValue('50');
    await expect(page.getByRole('button', { name: 'Mute music' })).toBeVisible();
    await volume.press('Home');
    await page.getByRole('button', { name: 'Unmute music' }).tap();
    await expect(volume).toHaveValue('70');
    await page.getByTestId('human-hand-tile').nth(3).getByRole('button').tap();
    await expect(volume).toBeHidden();
  });

  test('guided hands show both tile names inline on phones when voices are enabled', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('tile_voice', 'cantonese'));
    await page.goto('/play/game?table=guided');
    await page.getByTestId('human-hand-tile').first().getByRole('button').tap();
    await page.getByTestId('discard-tile-button').tap();
    await expect(page.getByTestId('game-phase-banner').getByText(/discarded \p{Script=Han}+ [A-Za-z]/u)).toBeVisible();
  });

  for (const mode of ['solo', 'multiplayer'] as const) {
    test(`${mode} speaks discards at the saved voice level with other audio muted`, async ({ page }) => {
      const levels: number[] = [];
      await page.exposeFunction('recordVoiceLevel', (volume: number) => levels.push(volume));
      await page.addInitScript(() => {
        // Existing players saved their language before voice volume was configurable.
        localStorage.setItem('tile_voice', 'english');
        localStorage.setItem('tile_voice_volume', '35');
        localStorage.setItem('sound_enabled', 'false');
        localStorage.setItem('music_enabled', 'false');
        window.speechSynthesis.speak = utterance => {
          (window as Window & { recordVoiceLevel: (value: number) => void }).recordVoiceLevel(utterance.volume);
        };
      });
      await startTable(page, mode);
      await expect(page.getByRole('button', { name: 'Music controls, muted' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Sound effects controls, muted' })).toBeVisible();
      await expect(page.getByRole('button', { name: 'Tile voice controls', exact: true })).toBeVisible();
      await page.getByTestId('human-hand-tile').first().getByRole('button').tap();
      expect(levels).toHaveLength(0);
      await page.getByRole('button', { name: /^Discard/ }).tap();
      await expect.poll(() => levels[0]).toBeCloseTo(0.35);
    });

    test(`${mode} controls tile voices independently and remembers the muted level`, async ({ page, context }) => {
      await startTable(page, mode);
      const tile = page.getByTestId('human-hand-tile').nth(3).getByRole('button');
      await tile.tap();
      const trigger = page.getByRole('button', { name: 'Tile voice controls, muted' });
      await expect(trigger).toBeInViewport({ ratio: 1 });
      await trigger.tap();
      const volume = page.getByRole('slider', { name: 'Tile voice volume' });
      await expect(volume).toHaveValue('0');
      await page.getByRole('button', { name: 'Unmute tile voices' }).tap();
      await expect(volume).toHaveValue('90');
      await volume.tap();
      await expect(volume).toHaveValue('50');
      await page.getByRole('button', { name: 'Mute tile voices' }).tap();
      await page.getByRole('button', { name: 'Close tile voice controls' }).tap();
      await expect(tile).toHaveAccessibleName(/selected/);
      await page.close();

      const next = await context.newPage();
      await next.setViewportSize({ width: 568, height: 320 });
      await startTable(next, mode === 'solo' ? 'multiplayer' : 'solo');
      const muted = next.getByRole('button', { name: 'Tile voice controls, muted' });
      await muted.tap();
      const restored = next.getByRole('slider', { name: 'Tile voice volume' });
      await expect(restored).toBeInViewport({ ratio: 1 });
      await next.getByRole('button', { name: 'Unmute tile voices' }).tap();
      await expect(restored).toHaveValue('50');
      await restored.press('Home');
      await next.getByRole('button', { name: 'Unmute tile voices' }).tap();
      await expect(restored).toHaveValue('90');
      await restored.press('Escape');
      await expect(next.getByRole('button', { name: 'Tile voice controls', exact: true })).toBeFocused();
      await next.goto('/settings');
      await expect(next.getByRole('slider', { name: 'Sound effects volume' })).toHaveValue('60');
      await expect(next.getByRole('slider', { name: 'Music volume' })).toHaveValue('70');
      await expect(next.getByRole('slider', { name: 'Tile voice volume' })).toHaveValue('90');
    });

    test(`${mode} remembers sound effects mute and volume across browser restarts`, async ({
      baseURL, viewport, storageState,
    }) => {
      const profile = await mkdtemp(join(tmpdir(), 'mahjong-effects-'));
      let initialState = storageState;
      let roomUrl: string | undefined;

      // Closing a persistent context quits Chromium. Only the profile survives.
      async function visit(check: (page: Page) => Promise<void>) {
        const context = await chromium.launchPersistentContext(profile, {
          baseURL, viewport, hasTouch: true, reducedMotion: 'reduce',
        });
        try {
          if (initialState) {
            await context.setStorageState(initialState);
            initialState = undefined;
          }
          const page = context.pages()[0];
          if (roomUrl) {
            await page.goto(roomUrl);
          } else {
            await startTable(page, mode);
            if (mode === 'multiplayer') roomUrl = page.url();
          }
          await check(page);
        } finally {
          await context.close();
        }
      }

      try {
        await visit(async page => {
          await page.getByRole('button', { name: 'Sound effects controls', exact: true }).tap();
          const level = page.getByRole('slider', { name: 'Sound effects volume' });
          await level.tap();
          await expect(level).toHaveValue('50');
          await page.getByRole('button', { name: 'Mute sound effects' }).tap();
          await expect(level).toHaveValue('0');
        });
        await visit(async page => {
          await page.getByRole('button', { name: 'Sound effects controls, muted' }).tap();
          const level = page.getByRole('slider', { name: 'Sound effects volume' });
          await expect(level).toHaveValue('0');
          await page.getByRole('button', { name: 'Unmute sound effects' }).tap();
          await expect(level).toHaveValue('50');
          await level.press('ArrowLeft');
          await expect(level).toHaveValue('45');
        });
        await visit(async page => {
          await page.getByRole('button', { name: 'Sound effects controls', exact: true }).tap();
          await expect(page.getByRole('slider', { name: 'Sound effects volume' })).toHaveValue('45');
        });
      } finally {
        await rm(profile, { recursive: true, force: true });
      }
    });

    test(`${mode} keeps effects and music independent across games on a phone`, async ({ page, context }) => {
      await startTable(page, mode);
      const tile = page.getByTestId('human-hand-tile').nth(3).getByRole('button');
      await tile.tap();
      const effects = page.getByRole('button', { name: 'Sound effects controls', exact: true });
      await expect(effects).toBeInViewport({ ratio: 1 });
      await effects.tap();
      const level = page.getByRole('slider', { name: 'Sound effects volume' });
      await expect(level).toHaveValue('60');
      await level.tap();
      await expect(level).toHaveValue('50');
      await page.getByRole('button', { name: 'Mute sound effects' }).tap();
      await expect(level).toHaveValue('0');
      await page.getByRole('button', { name: 'Close sound effects controls' }).tap();
      await expect(tile).toHaveAccessibleName(/selected/);
      await page.getByRole('button', { name: 'Music controls', exact: true }).tap();
      await expect(page.getByRole('slider', { name: 'Music volume' })).toHaveValue('70');
      await page.getByRole('button', { name: 'Mute music' }).tap();
      await page.close();

      const next = await context.newPage();
      await next.setViewportSize({ width: 568, height: 320 });
      await startTable(next, mode === 'solo' ? 'multiplayer' : 'solo');
      await next.getByRole('button', { name: 'Sound effects controls, muted' }).tap();
      const restored = next.getByRole('slider', { name: 'Sound effects volume' });
      await expect(restored).toBeInViewport({ ratio: 1 });
      await next.getByRole('button', { name: 'Unmute sound effects' }).tap();
      await expect(restored).toHaveValue('50');
      await restored.press('ArrowLeft');
      await expect(restored).toHaveValue('45');
      await restored.press('Escape');
      await expect(next.getByRole('button', { name: 'Sound effects controls', exact: true })).toBeFocused();
      await expect(next.getByRole('button', { name: 'Music controls, muted' })).toBeVisible();
      await next.goto('/settings');
      await expect(next.getByRole('slider', { name: 'Sound effects volume' })).toHaveValue('45');
      await expect(next.getByRole('checkbox', { name: 'Parlour music' })).not.toBeChecked();
    });

    test(`${mode} remembers mute and volume after closing the other game mode`, async ({ page, context }) => {
      await startTable(page, mode === 'solo' ? 'multiplayer' : 'solo');
      await page.getByRole('button', { name: 'Music controls' }).tap();
      const volume = page.getByRole('slider', { name: 'Music volume' });
      await volume.tap();
      await expect(volume).toHaveValue('50');
      await page.getByRole('button', { name: 'Mute music' }).tap();
      await page.close();

      // A new tab keeps the browser's saved preferences but drops all in-memory game state.
      const reopened = await context.newPage();
      await startTable(reopened, mode);
      await reopened.getByRole('button', { name: 'Music controls, muted' }).tap();
      const restored = reopened.getByRole('slider', { name: 'Music volume' });
      await expect(restored).toHaveValue('0');
      await reopened.getByRole('button', { name: 'Unmute music' }).tap();
      await expect(restored).toHaveValue('50');
      await restored.press('ArrowLeft');
      await expect(restored).toHaveValue('45');
      await reopened.close();

      const next = await context.newPage();
      await startTable(next, mode, { replaceSoloSave: true });
      await next.getByRole('button', { name: 'Music controls', exact: true }).tap();
      await expect(next.getByRole('slider', { name: 'Music volume' })).toHaveValue('45');
    });

    test(`${mode} keeps the selected tile while changing music on a phone`, async ({ page }) => {
      await startTable(page, mode);
      const trigger = page.getByRole('button', { name: /Music controls/ });
      await expect(trigger).toBeInViewport({ ratio: 1 });
      const tile = page.getByTestId('human-hand-tile').nth(3).getByRole('button');
      await tile.tap();
      const url = page.url();
      await trigger.tap();
      const volume = page.getByRole('slider', { name: 'Music volume' });
      await expect(volume).toBeInViewport({ ratio: 1 });
      await volume.tap();
      await expect(volume).toHaveValue('50');
      await page.getByRole('button', { name: 'Mute music' }).tap();
      await page.getByRole('button', { name: 'Close music controls' }).tap();
      await expect(trigger).toHaveAccessibleName(/muted/);
      await page.setViewportSize({ width: 568, height: 320 });
      await trigger.tap();
      await expect(volume).toBeInViewport({ ratio: 1 });
      const bar = page.getByRole('dialog', { name: 'Music controls' });
      const firstCount = page.getByTestId('opponent-tile-count').filter({ visible: true }).first();
      const { x, width } = (await bar.boundingBox())!;
      expect(x + width).toBeLessThanOrEqual((await firstCount.boundingBox())!.x);
      await page.getByRole('button', { name: 'Unmute music' }).tap();
      await expect(volume).toHaveValue('50');
      await volume.press('ArrowRight');
      await expect(volume).toHaveValue('55');
      await volume.press('Escape');
      await expect(trigger).toBeFocused();
      await expect(tile).toHaveAccessibleName(/selected/);
      await expect(page).toHaveURL(url);
      await page.goto('/settings');
      await expect(page.getByRole('checkbox', { name: 'Parlour music' })).toBeChecked();
      await expect(page.getByRole('slider', { name: /Music volume/ })).toHaveValue('55');
    });
  }
});
