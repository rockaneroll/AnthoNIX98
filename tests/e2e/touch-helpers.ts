import type { Page } from '@playwright/test';
import { box, frame } from './helpers.ts';

export type Point = { x: number; y: number };

export async function doubleTap(page: Page, at: Point) {
  await page.touchscreen.tap(at.x, at.y);
  await page.touchscreen.tap(at.x, at.y);
  await page.waitForTimeout(600);
}

export const middle = async (page: Page, id: string) => {
  const bar = await box(frame(page, id).locator('.frame__bar'));
  return { x: bar.x + 50, y: bar.y + bar.height / 2 };
};

/** Records the mouse presses and clicks that reach the page, by the window and the part they land on. */
export async function listen(page: Page) {
  await page.evaluate(() => {
    const seen: string[] = [];
    Object.assign(window, { seen });
    for (const type of ['mousedown', 'mouseup', 'click', 'dblclick'])
      document.addEventListener(
        type,
        (event) => {
          const target = event.target as Element;
          const part = target.closest('.frame__bar') ? 'bar' : 'inside';
          seen.push(
            `${type} ${part} ${target.closest('[data-window]')?.getAttribute('data-window')}`,
          );
        },
        true,
      );
  });
  return () => page.evaluate(() => (window as unknown as { seen: string[] }).seen.splice(0));
}
