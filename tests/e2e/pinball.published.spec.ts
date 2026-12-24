import { expect, test } from '@playwright/test';
import { windows } from '../../windows.config.ts';
import { frame, shortcut } from './helpers.ts';

test.skip(!windows.some(({ id }) => id === 'pinball'), 'this site has no pinball table');

test('a visitor who does not play does not load the game', async ({ page }) => {
  const loaded: string[] = [];
  page.on('request', (request) => {
    if (/\/pinball[^/]*\.js$/.test(request.url())) loaded.push(request.url());
  });
  await page.goto('./?wake', { waitUntil: 'networkidle' });
  await expect(shortcut(page, 'pinball')).toBeVisible();
  expect(loaded).toEqual([]);
  await shortcut(page, 'pinball').press('Enter');
  await expect(frame(page, 'pinball').locator('canvas')).toBeVisible();
  expect(loaded).toHaveLength(1);
});
