import { test, expect, type Page } from '@playwright/test';

test.use({ viewport: { width: 320, height: 568 }, reducedMotion: 'reduce' });

test('Reference ranks exact definitions first and filters the query by tab', async ({ page }) => {
  await page.goto('/reference');
  const search = page.getByRole('searchbox');
  await search.fill(' PUNG ');
  const results = page.getByRole('tabpanel').getByRole('heading');
  await expect(results.first()).toHaveText('Pung');
  await page.getByRole('tab', { name: 'Glossary' }).click();
  await expect(results.first()).toHaveText('Pung');
  await expect(page.getByText('Dragon Pung', { exact: true })).toHaveCount(0);
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: 'All' })).toBeFocused();
  await search.fill('dragon');
  await expect(results.first()).toHaveText('Dragon');
  await page.getByRole('tab', { name: 'Tiles' }).click();
  await expect(results).toHaveText(['Red Dragon', 'Green Dragon', 'White Dragon']);
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: 'Glossary' })).toBeFocused();
  await search.clear();
  await expect(page.getByRole('tab', { name: 'Glossary' })).toHaveAttribute('aria-selected', 'true');
});

test('Reference and the Bamboo lesson share the bird illustration', async ({ page }) => {
  await page.goto('/reference');
  await page.getByRole('searchbox').fill('1 bamboo');
  const bird = page.getByRole('img', { name: 'One Bamboo' }).first();
  await expect(bird).toBeVisible();
  const src = await bird.locator('img').getAttribute('src');
  await page.goto('/learn/1/1-3');
  await expect(bird.locator('img')).toHaveAttribute('src', src!);
  await expect(bird).toBeInViewport();
});

for (const credit of [true, false]) {
  test(credit ? 'complete and continue earns credit' : 'reading ahead earns no credit', async ({ page }) => {
    await page.goto('/learn/1/1-1');
    if (credit) await page.getByRole('button', { name: /Complete and continue/ }).click();
    else await page.getByRole('link', { name: /Read ahead without credit/ }).click();
    await expect(page).toHaveURL(/\/learn\/1\/1-2$/);
    await expect(page.getByRole('button', { name: /Take Quiz/ })).toBeVisible();
    await expect(page.getByRole('button', { name: /Complete and continue/ })).toHaveCount(0);
    await expect(page.getByRole('link', { name: /continue with Welcome/ })).toHaveCount(credit ? 0 : 1);
    await page.goto('/learn');
    await expect(page.getByText(new RegExp('^' + Number(credit) + '/56 lessons completed'))).toBeVisible();
  });
}

test('a blocked save keeps the lesson open until the learner retries', async ({ page }) => {
  await page.goto('/learn/1/1-1');
  const key = '@mahjong_completed_lessons';
  await page.evaluate(key => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (slot, value) {
      if (slot === key) {
        Storage.prototype.setItem = write;
        throw new DOMException('Full', 'QuotaExceededError');
      }
      write.call(this, slot, value);
    };
  }, key);
  await page.getByRole('button', { name: 'Complete and continue' }).click();
  const dialog = page.getByRole('dialog', { name: /Lesson Complete/ });
  await expect(dialog.getByRole('alert')).toContainText('couldn’t save');
  await expect(dialog.getByTestId('next-lesson-button')).toContainText('Read ahead without credit');
  await expect(page).toHaveURL(/\/learn\/1\/1-1$/);
  expect(await page.evaluate(key => localStorage.getItem(key), key)).toBeNull();
  await dialog.getByRole('button', { name: 'Retry save' }).click();
  await expect(dialog.getByTestId('lesson-progress-gain')).toContainText('1 of');
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!), key)).toEqual(['1-1']);
  await dialog.getByTestId('next-lesson-button').click();
  await expect(page).toHaveURL(/\/learn\/1\/1-2$/);
  await expect(page.getByRole('button', { name: /Take Quiz/ })).toBeVisible();
});

async function openPractice(page: Page) {
  await page.goto('/practice');
  // The mastery badges load after hydration and can move the cards.
  await expect(page.getByText('Recommended', { exact: true })).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

test('opening the photo scorer and going back restores the menu position and focus', async ({ page }) => {
  await openPractice(page);
  const card = page.getByTestId('practice-card-photo-scorer');
  await card.evaluate(el => el.scrollIntoView({ block: 'center' }));
  await card.focus();
  const offset = await page.evaluate(() => scrollY);
  expect(offset).toBeGreaterThan(0);
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { name: /Photo Hand Scorer/i })).toBeFocused();
  await expect(page.getByText('Scan hand photo')).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => scrollY)).toBe(0);
  await page.getByRole('button', { name: /Back/ }).first().click();
  await expect(card).toBeFocused();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(offset);
});

for (const mode of ['tile-quiz', 'scoring-quiz', 'hand-recognition']) {
  test(mode + ' starts ungraded and counts only submitted answers', async ({ page }) => {
    await openPractice(page);
    await page.getByTestId('practice-card-' + mode).click();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await expect(page.getByText('0 correct')).toBeVisible();
    if (mode === 'hand-recognition') {
      expect(await page.getByRole('main').getByRole('img').count()).toBeGreaterThanOrEqual(12);
      await page.getByRole('button', { name: 'Valid', exact: true }).click();
    } else if (mode === 'scoring-quiz') {
      await expect(page.getByText(/\+\d/)).toHaveCount(0);
      await page.getByRole('button', { name: /\d+ fan/ }).first().click();
      await expect(page.getByText(/\+\d/).first()).toBeVisible();
    } else {
      await page.getByTestId(/^tile-option-/).first().click();
    }
    await expect(page.getByRole('group', { name: /^(Correct!|Not quite)$/ })).toBeFocused();
    const score = page.getByText(/^[01]\/1 correct$/);
    await expect(score).toBeVisible();
    await page.getByRole('button', { name: 'Next Question' }).click();
    await expect(score).toBeVisible();
    await expect(page.getByText('Question 2 of 10')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await page.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(page.getByTestId('practice-card-' + mode)).toBeFocused();
  });
}

test('a full scoring round opens the result at the top and resets on retry', async ({ page }) => {
  await openPractice(page);
  await page.getByTestId('practice-card-scoring-quiz').click();
  for (let i = 1; i <= 10; i++) {
    await expect(page.getByText(`Question ${i} of 10`, { exact: true })).toBeVisible();
    await page.getByRole('button', { name: /\d+ fan/ }).first().click();
    await page.getByRole('button', { name: i === 10 ? 'See Results' : 'Next Question' }).click();
  }
  const result = page.getByRole('heading', { name: 'Quiz Complete' });
  await expect(result).toBeFocused();
  await expect(result).toBeInViewport({ ratio: 1 });
  await page.getByRole('button', { name: 'Try Again' }).click();
  await expect(page.getByRole('heading', { name: 'Scoring Quiz' })).toBeFocused();
  await expect(page.getByText('0 correct')).toBeVisible();
});
