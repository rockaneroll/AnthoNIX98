import { expect, test, type Page } from '@playwright/test';
import { box, control } from './helpers.ts';
import { isUp, note, openPinball, pinball, table } from './pinball-helpers.ts';

test('the mouse starts a game and works the flipper on its side of the table', async ({ page }) => {
  await openPinball(page);
  const { x, y, width, height } = await box(table(page));
  await page.mouse.click(x + width / 4, y + height / 3);
  await expect(note(page)).toContainText('Hold');
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await expect(note(page)).toBeHidden();
  await page.mouse.down();
  await expect.poll(() => isUp(page, 'left')).toBe(true);
  expect(await isUp(page, 'right')).toBe(false);
  await page.mouse.up();
});

test('beside the table the mouse does nothing to it', async ({ page }) => {
  await openPinball(page);
  await pinball(page).locator('.pinball__call').click();
  await expect(note(page)).toContainText('start');
});

/** Counts the tones that are made from now on. */
const tones = (page: Page) =>
  page.evaluate(() => {
    const counted = { tones: 0 };
    Object.assign(window, { counted });
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...when) {
      counted.tones += 1;
      start.apply(this, when);
    };
    return undefined;
  });
const counted = (page: Page) =>
  page.evaluate(() => (window as unknown as { counted: { tones: number } }).counted.tones);

test('it is heard until its sound is turned off', async ({ page }) => {
  await openPinball(page);
  await tones(page);
  await page.keyboard.press('Enter');
  // The first presses may come before the browser has its sound ready.
  await expect
    .poll(async () => {
      await page.keyboard.press('z', { delay: 60 });
      return counted(page);
    })
    .toBeGreaterThan(0);
  await control(pinball(page), 'Sound').click();
  await expect(table(page)).toBeFocused();
  const before = await counted(page);
  for (let i = 0; i < 3; i += 1) await page.keyboard.press('z', { delay: 60 });
  await page.waitForTimeout(200);
  expect(await counted(page)).toBe(before);
});

test('with less motion no lamp blinks and the beam stands still', async ({ page }) => {
  await openPinball(page);
  const changes = async () => {
    const picture = () =>
      pinball(page)
        .locator('canvas')
        .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
    const seen = new Set<string>();
    for (let i = 0; i < 5; i += 1) {
      seen.add(await picture());
      await page.waitForTimeout(150);
    }
    return seen.size;
  };
  await page.keyboard.press('Enter');
  expect(await changes()).toBeGreaterThan(1);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(100);
  expect(await changes()).toBe(1);
});

test('a larger window has a larger table, as sharp as the screen', async ({ page }) => {
  await openPinball(page);
  const before = await box(table(page));
  await control(pinball(page), 'Maximise').click();
  await expect.poll(async () => (await box(table(page))).height).toBeGreaterThan(before.height);
  const { width } = await box(table(page));
  await expect
    .poll(() =>
      pinball(page)
        .locator('canvas')
        .evaluate((canvas: HTMLCanvasElement) => canvas.width / devicePixelRatio),
    )
    .toBeCloseTo(width, -1);
});
