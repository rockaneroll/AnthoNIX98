import { expect, test } from '@playwright/test';
import { openPinball, pinball } from './pinball-helpers.ts';

test('in high contrast the table, the display and the words keep an edge', async ({ page }) => {
  await page.emulateMedia({ forcedColors: 'active' });
  await openPinball(page);
  for (const part of ['table', 'figures', 'call', 'note'])
    await expect(pinball(page).locator(`.pinball__${part}`)).toHaveCSS('border-top-style', 'solid');
});
