import { expect, type Page } from '@playwright/test';
import { control, frame, shortcut } from './helpers.ts';

export const pinball = (page: Page) => frame(page, 'pinball');
export const table = (page: Page) => pinball(page).locator('.pinball__table');
export const note = (page: Page) => pinball(page).locator('.pinball__note');
/** The number after a name in the green display. */
export const figure = (page: Page, name: string) =>
  pinball(page).locator('dt', { hasText: name }).locator('xpath=following-sibling::dd');

export async function openPinball(page: Page) {
  await page.goto('./?wake');
  await control(frame(page, 'about'), 'Close').click();
  await shortcut(page, 'pinball').press('Enter');
  await expect(note(page)).toContainText('start');
}

/** Whether a flipper is up: red or white where its end is then, and dark water where nothing is. */
export const isUp = (page: Page, side: 'left' | 'right') =>
  pinball(page)
    .locator('canvas')
    .evaluate((canvas: HTMLCanvasElement, left) => {
      const scale = canvas.width / 300;
      const [red = 0] =
        canvas
          .getContext('2d')
          ?.getImageData(Math.round((left ? 122 : 156) * scale), Math.round(437 * scale), 1, 1)
          .data ?? [];
      return red > 120;
    }, side === 'left');
