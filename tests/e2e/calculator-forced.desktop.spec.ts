import { expect, test } from '@playwright/test';
import { control, frame, shortcut } from './helpers.ts';

test('in high contrast the display and the keys of the calculator keep an edge', async ({
  page,
}) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await page.goto('./?wake');
  await shortcut(page, 'calculator').press('Enter');
  const window = frame(page, 'calculator');
  for (const part of [window.getByRole('status', { name: 'Display' }), control(window, '7')])
    await expect(part).toHaveCSS('border-top-style', 'solid');
});
