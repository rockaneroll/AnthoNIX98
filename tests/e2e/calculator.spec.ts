import { expect, test, type Page } from '@playwright/test';
import { box, control, frame, shortcut, task } from './helpers.ts';

const calculator = (page: Page) => frame(page, 'calculator');
const display = (page: Page) => calculator(page).getByRole('status', { name: 'Display' });
const key = (page: Page, name: string) => control(calculator(page), name);
const press = async (page: Page, ...names: string[]) => {
  for (const name of names) await key(page, name).click();
};

test.beforeEach(async ({ page }) => {
  await page.goto('./?wake');
  await control(frame(page, 'about'), 'Close').click();
  await shortcut(page, 'calculator').press('Enter');
  await expect(display(page)).toHaveText('0');
});

test('its keys do all four operations, with decimals, Backspace and Clear', async ({ page }) => {
  await press(page, '1', '2', 'Point', '5', 'Add', '3', '0', 'Backspace', 'Equals');
  await expect(display(page)).toHaveText('15.5');
  await press(page, 'Multiply', '2', 'Subtract');
  await expect(display(page)).toHaveText('31');
  await press(page, '6', 'Divide', '4', 'Equals');
  await expect(display(page)).toHaveText('6.25');
  await press(page, 'Clear');
  await expect(display(page)).toHaveText('0');
  await press(page, '7', '8', '9');
  await expect(display(page)).toHaveText('789');
});

test('dividing by zero says so in words, inside the display', async ({ page }) => {
  await press(page, '5', 'Divide', '0', 'Equals');
  await expect(display(page)).toHaveText('Cannot divide by zero');
  const fits = await display(page).evaluate(
    (node) => node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight,
  );
  expect(fits).toBe(true);
  await press(page, '4');
  await expect(display(page)).toHaveText('4');
});

test('it opens with the keyboard on the display, and types everything', async ({ page }) => {
  await expect(display(page)).toBeFocused();
  await page.keyboard.type('12.5*4');
  await page.keyboard.press('Enter');
  await expect(display(page)).toHaveText('50');
  await page.keyboard.type('/8-1=');
  await expect(display(page)).toHaveText('5.25');
  await page.keyboard.type('1,75');
  await page.keyboard.press('Backspace');
  await expect(display(page)).toHaveText('1.7');
  // What belongs to the browser stays with the browser.
  await page.keyboard.press('Alt+9');
  await expect(display(page)).toHaveText('1.7');
  await page.keyboard.press('Escape');
  await expect(display(page)).toHaveText('0');
});

test('Enter means "=" after a press with the mouse, and presses a key the keyboard went to', async ({
  page,
}) => {
  await press(page, '2', 'Add', '3');
  await page.keyboard.press('Enter');
  await expect(display(page)).toHaveText('5');
  await key(page, '7').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await expect(display(page)).toHaveText('77');
});

test('it hears only what is typed in its own window, and starts at 0 when opened again', async ({
  page,
}) => {
  await page.keyboard.type('8');
  await shortcut(page, 'about').press('Enter');
  await expect(frame(page, 'about')).toBeVisible();
  await page.keyboard.type('1');
  await expect(display(page)).toHaveText('8');
  await task(page, 'calculator').click();
  await expect(display(page)).toBeFocused();
  await page.keyboard.type('6');
  await expect(display(page)).toHaveText('86');
  await control(calculator(page), 'Close').click();
  await shortcut(page, 'calculator').press('Enter');
  await expect(display(page)).toHaveText('0');
});

test('every key is in the window as it opens, and the longest number fits at any size', async ({
  page,
}, info) => {
  const all = calculator(page).locator('.calculator__key');
  await expect(all).toHaveCount(18);
  const outside = () =>
    calculator(page)
      .locator('.frame__body')
      .evaluate((node) => [
        node.scrollHeight - node.clientHeight,
        node.scrollWidth - node.clientWidth,
      ]);
  expect(await outside()).toEqual([0, 0]);
  // On touch every key is for a finger.
  const least = info.project.use.hasTouch ? 44 : 24;
  for (const one of await all.all()) {
    const { width, height } = await box(one);
    expect(Math.min(width, height)).toBeGreaterThanOrEqual(least);
  }
  // -1.23456789012e-10, as long as a number gets, in the narrowest window there can be.
  await page.setViewportSize({ width: 240, height: 568 });
  await page.keyboard.type('0-1.23456789012/10000000000=');
  await expect(display(page)).toHaveText('-1.23456789012e-10');
  expect((await box(calculator(page))).width).toBeLessThanOrEqual(240);
  const fits = await display(page).evaluate(
    (node) => node.scrollWidth <= node.clientWidth && node.scrollHeight <= node.clientHeight,
  );
  expect(fits).toBe(true);
});
