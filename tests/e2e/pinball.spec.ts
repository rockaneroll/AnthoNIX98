import { expect, test } from '@playwright/test';
import { control, frame, shortcut, tab, task } from './helpers.ts';
import { figure, isUp, note, openPinball, pinball, table } from './pinball-helpers.ts';

test.beforeEach(({ page }) => openPinball(page));

test('it opens with the keyboard at the table: Enter starts, Space is the spring, and the ball scores', async ({
  page,
}) => {
  await expect(table(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(figure(page, 'Ball')).toHaveText('1 of 3');
  await expect(note(page)).toContainText('draw the spring');
  await expect(pinball(page).getByRole('status')).toContainText('02:10');
  await page.keyboard.press('Space', { delay: 900 });
  await expect(note(page)).toBeHidden();
  await expect(figure(page, 'Score')).not.toHaveText('0', { timeout: 15_000 });
});

test('each flipper has two keys, and stays up as long as one is held', async ({ page }) => {
  await page.keyboard.press('Enter');
  for (const [side, ...keys] of [
    ['left', 'ArrowLeft', 'z'],
    ['right', 'ArrowRight', '/'],
  ] as const) {
    for (const key of keys) {
      await page.keyboard.down(key);
      await expect.poll(() => isUp(page, side), key).toBe(true);
      await page.keyboard.up(key);
      await expect.poll(() => isUp(page, side), key).toBe(false);
    }
  }
});

test('P pauses and goes on, and so does everything that takes the window away', async ({
  page,
}) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('p');
  await expect(note(page)).toContainText('Paused');
  await page.keyboard.press('p');
  await expect(note(page)).not.toContainText('Paused');
  await task(page, 'pinball').click();
  await expect(pinball(page)).toBeHidden();
  await task(page, 'pinball').click();
  await expect(note(page)).toContainText('Paused');
  await table(page).focus();
  await page.keyboard.press('Enter');
  await expect(note(page)).not.toContainText('Paused');
  // Another tab in front.
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(note(page)).toContainText('Paused');
});

test('the best score is there the next time, and a new game begins at 0', async ({ page }) => {
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space', { delay: 900 });
  await expect(figure(page, 'Score')).not.toHaveText('0', { timeout: 15_000 });
  await page.keyboard.press('p');
  await expect(note(page)).toContainText('Paused');
  const best = await figure(page, 'Best').textContent();
  expect(best).toBe(await figure(page, 'Score').textContent());
  await openPinball(page);
  await expect(figure(page, 'Best')).toHaveText(best ?? '');
  await control(pinball(page), 'New game').click();
  await expect(figure(page, 'Score')).toHaveText('0');
  await expect(figure(page, 'Ball')).toHaveText('1 of 3');
});

test('its buttons are reached with Tab and pressed with Space, which is not the spring there', async ({
  page,
}) => {
  await tab(page);
  await expect(control(pinball(page), 'New game')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(figure(page, 'Ball')).toHaveText('1 of 3');
  await tab(page);
  const sound = control(pinball(page), 'Sound');
  await expect(sound).toHaveAttribute('aria-pressed', 'true');
  await page.keyboard.press('Space');
  await expect(sound).toHaveAttribute('aria-pressed', 'false');
  await expect(note(page)).toContainText('draw the spring');
});

test('the whole table and the score are in the window as it opens', async ({ page }) => {
  const outside = await pinball(page)
    .locator('.frame__body')
    .evaluate((node) => [
      node.scrollHeight - node.clientHeight,
      node.scrollWidth - node.clientWidth,
    ]);
  expect(outside).toEqual([0, 0]);
  const spare = await pinball(page)
    .locator('.pinball__panel')
    .evaluate((node) => node.clientHeight - node.scrollHeight);
  expect(spare).toBeGreaterThanOrEqual(0);
});

test('closing it in the middle of a game leaves nothing behind', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  await page.keyboard.press('Enter');
  await page.keyboard.press('Space', { delay: 400 });
  await control(pinball(page), 'Close').click();
  await expect(pinball(page)).toBeHidden();
  await shortcut(page, 'pinball').press('Enter');
  await expect(note(page)).toContainText('start');
  await expect(frame(page, 'pinball')).toHaveCount(1);
  expect(errors).toEqual([]);
});
