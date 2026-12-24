import { expect, test, type Page } from '@playwright/test';
import { box, control, frame, shortcut } from './helpers.ts';
import { figure, isUp, note, pinball, table } from './pinball-helpers.ts';

async function open(page: Page) {
  await page.goto('./?wake');
  await control(frame(page, 'about'), 'Close').tap();
  await shortcut(page, 'pinball').tap();
  await expect(note(page)).toContainText('Tap to start');
}

/** A finger that stays down, which a tap cannot do. */
const finger = (page: Page, type: 'pointerdown' | 'pointerup', x: number, y: number, id = 7) =>
  page.evaluate(
    ([kind, clientX, clientY, pointerId]) => {
      const at = document.elementFromPoint(clientX, clientY);
      at?.dispatchEvent(
        new PointerEvent(kind, {
          clientX,
          clientY,
          pointerId,
          pointerType: 'touch',
          bubbles: true,
          cancelable: true,
        }),
      );
    },
    [type, x, y, id] as const,
  );

test('a tap starts, a held finger draws the spring, and two thumbs beside the table are the flippers', async ({
  page,
}) => {
  await open(page);
  await table(page).tap();
  await expect(figure(page, 'Ball')).toHaveText('1 of 3');
  await expect(note(page)).toContainText('Hold the table');
  const { x, y, width, height } = await box(table(page));
  await finger(page, 'pointerdown', x + width / 2, y + height / 2);
  await expect(note(page)).toBeHidden();
  await page.waitForTimeout(700);
  await finger(page, 'pointerup', x + width / 2, y + height / 2);
  await expect(figure(page, 'Score')).not.toHaveText('0', { timeout: 15_000 });
  const low = y + height * 0.8;
  await finger(page, 'pointerdown', x - 6, low, 11);
  await expect.poll(() => isUp(page, 'left')).toBe(true);
  expect(await isUp(page, 'right')).toBe(false);
  await finger(page, 'pointerdown', x + width + 6, low, 12);
  await expect.poll(() => isUp(page, 'right')).toBe(true);
  await finger(page, 'pointerup', x - 6, low, 11);
  await expect.poll(() => isUp(page, 'left')).toBe(false);
  expect(await isUp(page, 'right')).toBe(true);
  await finger(page, 'pointerup', x + width + 6, low, 12);
});

// Upright and sideways, with what is left under the browser's own bars, and the smallest phone there is.
for (const [width, height] of [
  [390, 664],
  [320, 568],
  [844, 340],
  [568, 320],
] as const) {
  test(`at ${width} by ${height} the table, the score and the buttons are all on the screen`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await open(page);
    const area = await box(page.locator('.area'));
    for (const part of [
      table(page),
      pinball(page).locator('.pinball__figures'),
      pinball(page).locator('.pinball__call'),
      control(pinball(page), 'New game'),
      control(pinball(page), 'Sound'),
    ]) {
      const at = await box(part);
      expect(at.x).toBeGreaterThanOrEqual(0);
      expect(at.x + at.width).toBeLessThanOrEqual(width);
      expect(at.y).toBeGreaterThanOrEqual(area.y);
      expect(at.y + at.height).toBeLessThanOrEqual(area.y + area.height);
    }
    for (const name of ['New game', 'Sound'])
      expect((await box(control(pinball(page), name))).height).toBeGreaterThanOrEqual(44);
    // The words fit as well: nobody scrolls while a ball is on the table.
    await table(page).tap();
    await expect(pinball(page).locator('.pinball__left')).toHaveText('4 to go');
    const hidden = await pinball(page)
      .locator('.pinball__call')
      .evaluate((node) => node.scrollHeight - node.clientHeight);
    expect(hidden).toBeLessThanOrEqual(0);
  });
}
