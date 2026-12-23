import { expect, test } from '@playwright/test';
import { box, control, frame, openSampler, shortcut, task } from './helpers.ts';
import { music } from './music-helpers.ts';
import { middle } from './touch-helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.goto('./?wake');
  await expect(frame(page, 'about')).toBeVisible();
});

test('Maximise, Restore, Minimise and a double tap on the title bar work by touch', async ({
  page,
}) => {
  const about = frame(page, 'about');
  const area = await box(page.locator('.area'));
  const before = await box(about);
  await control(about, 'Maximise').tap();
  expect(await box(about)).toEqual(area);
  await expect(about.locator('.frame__grip')).toBeHidden();
  await control(about, 'Restore').tap();
  expect(await box(about)).toEqual(before);
  // Two taps are one double-click: the window fills the screen once, and the next two bring it back. Some phones make
  // a double-click of the same two taps as well, which changes nothing more.
  const title = about.locator('.frame__title');
  await title.tap();
  await title.tap();
  await title.dispatchEvent('dblclick');
  await page.waitForTimeout(500);
  expect(await box(about)).toEqual(area);
  await title.tap();
  await title.tap();
  await page.waitForTimeout(500);
  expect(await box(about)).toEqual(before);
  // Taps far apart in time are not a double-click.
  await title.tap();
  await page.waitForTimeout(600);
  await title.tap();
  expect(await box(about)).toEqual(before);
  await control(about, 'Minimise').tap();
  await expect(about).toBeHidden();
  await task(page, 'about').tap();
  expect(await box(about)).toEqual(before);
});

test('right after two taps, a tap anywhere else counts, and the side button of a pen is no tap', async ({
  page,
}) => {
  const about = frame(page, 'about');
  const area = await box(page.locator('.area'));
  const before = await box(about);
  const at = await middle(page, 'about');
  await page.touchscreen.tap(at.x, at.y);
  await page.touchscreen.tap(at.x, at.y);
  expect(await box(about)).toEqual(area);
  await control(about, 'Restore').tap();
  expect(await box(about)).toEqual(before);
  await page.waitForTimeout(600);
  await about.locator('.frame__title').evaluate((title) => {
    for (let press = 0; press < 2; press++)
      for (const type of ['pointerdown', 'pointerup'])
        title.dispatchEvent(
          new PointerEvent(type, {
            pointerType: 'pen',
            pointerId: 9,
            button: 2,
            isPrimary: true,
            bubbles: true,
          }),
        );
  });
  expect(await box(about)).toEqual(before);
});

test('one tap opens an icon', async ({ page }) => {
  await control(frame(page, 'about'), 'Close').tap();
  await shortcut(page, 'about').tap();
  await expect(frame(page, 'about')).toBeVisible();
});

test('touch targets are at least 44 pixels high on a phone', async ({ page }) => {
  await openSampler(page);
  for (const button of await page.locator('button:visible, input[type=text]:visible').all()) {
    const { height } = await box(button);
    expect(height, (await button.textContent()) ?? '').toBeGreaterThanOrEqual(44);
  }
});

test('on a phone held sideways a window stays on the screen, and Maximise fills it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.reload();
  const about = frame(page, 'about');
  const area = await box(page.locator('.area'));
  expect(area.width).toBe(844);
  const window = await box(about);
  expect(window.width).toBeLessThan(area.width);
  expect(window.y).toBeGreaterThanOrEqual(area.y);
  expect(window.y + window.height).toBeLessThanOrEqual(area.y + area.height);
  await control(about, 'Maximise').tap();
  expect(await box(about)).toEqual(area);
});

test('on a phone held sideways the music window opens filling the screen, its parts side by side', async ({
  page,
}) => {
  const opens = async (width: number, height: number) => {
    await page.setViewportSize({ width, height });
    await page.reload();
    await expect(frame(page, 'about')).toBeVisible();
    // About may cover the icon on so short a screen.
    await shortcut(page, 'music').focus();
    await page.keyboard.press('Enter');
    await expect(music(page).locator('.music')).toBeVisible();
    return box(page.locator('.area'));
  };
  // With the browser's own bars, a phone on its side has less height than its screen.
  for (const [width, height] of [
    [844, 390],
    [844, 330],
    [740, 360],
  ] as const) {
    const size = `${width}x${height}`;
    const area = await opens(width, height);
    expect(await box(music(page)), size).toEqual(area);
    const [keys, artist] = await Promise.all(
      ['.music__keys', '#music-artist'].map((part) => box(music(page).locator(part))),
    );
    expect(artist!.x, size).toBeGreaterThan(keys!.x + keys!.width);
    // Every other window keeps its own size, even one a little too tall for the screen.
    expect((await box(frame(page, 'about'))).width, size).toBeLessThan(area.width);
    await control(music(page), 'Restore').tap();
    expect((await box(music(page))).width, size).toBeLessThan(area.width);
  }
  // Too narrow for the parts side by side, or upright, it opens at its own size.
  for (const [width, height] of [
    [568, 320],
    [390, 844],
  ] as const) {
    const area = await opens(width, height);
    expect((await box(music(page))).height, `${width}x${height}`).toBeLessThanOrEqual(area.height);
    await expect(control(music(page), 'Maximise'), `${width}x${height}`).toBeVisible();
  }
});

test('no start-up line wraps on the narrowest phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto('./');
  await page.keyboard.press('Space');
  const text = page.getByLabel('Starting').locator('pre');
  await expect(text).toContainText('see LAMP.TXT');
  const { shown, written } = await text.evaluate((node) => ({
    shown: Math.round(node.clientHeight / parseFloat(getComputedStyle(node).lineHeight)),
    written: (node.textContent ?? '').trimEnd().split('\n').length,
  }));
  expect(shown - written).toBeLessThanOrEqual(1);
});
