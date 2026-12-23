import { expect, test } from '@playwright/test';
import { box, frame, shortcut } from './helpers.ts';

// What is left of a phone's 390 pixels under the browser's own bars, and the smallest phone there is.
for (const [width, height] of [
  [844, 340],
  [568, 320],
] as const) {
  test(`on a phone held sideways, ${width} by ${height}, every key of the calculator is on the screen`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto('./?wake');
    await frame(page, 'about').getByRole('button', { name: 'Close' }).tap();
    await shortcut(page, 'calculator').tap();
    const calculator = frame(page, 'calculator');
    const display = calculator.getByRole('status', { name: 'Display' });
    await expect(display).toHaveText('0');
    const area = await box(page.locator('.area'));
    const shown = await box(display);
    for (const key of await calculator.locator('.calculator__key').all()) {
      const { x, y, height } = await box(key);
      expect(y).toBeGreaterThanOrEqual(area.y);
      expect(y + height).toBeLessThanOrEqual(area.y + area.height);
      expect(height).toBeGreaterThanOrEqual(28);
      expect(x).toBeGreaterThan(shown.x + shown.width);
    }
    for (const name of ['9', 'Divide', '4', 'Equals'])
      await calculator.getByRole('button', { name, exact: true }).tap();
    await expect(display).toHaveText('2.25');
  });
}
