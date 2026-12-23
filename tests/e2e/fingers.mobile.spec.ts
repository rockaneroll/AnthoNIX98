import { expect, test, type Page } from '@playwright/test';
import { box, control, frame, shortcut } from './helpers.ts';
import { music, openMusic, received } from './music-helpers.ts';
import { doubleTap, listen, middle, type Point } from './touch-helpers.ts';

/**
 * Real fingers along a path, one point for each: the browser decides, as on a phone, whether it scrolls the page or
 * moves what they are on. `hold` keeps them down at the start first. Playwright has this only in Chromium.
 */
async function fingers(page: Page, path: Point[][], hold = 0) {
  const cdp = await page.context().newCDPSession(page);
  const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', points: Point[]) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
  const [first = [], ...rest] = path;
  await send('touchStart', first);
  if (hold) await page.waitForTimeout(hold);
  for (const points of rest) await send('touchMove', points);
  await send('touchEnd', []);
  await cdp.detach();
}

const steps = (from: Point, to: Point) =>
  Array.from({ length: 7 }, (_, step) => [
    { x: from.x + ((to.x - from.x) * step) / 6, y: from.y + ((to.y - from.y) * step) / 6 },
  ]);
const swipe = (page: Page, from: Point, to: Point) => fingers(page, steps(from, to));

test.beforeEach(async ({ page }) => {
  await page.goto('./?wake');
  await expect(frame(page, 'about')).toBeVisible();
});

test('a finger drags a window by its title bar, and the window stays on the screen', async ({
  page,
}) => {
  const about = frame(page, 'about');
  const area = await box(page.locator('.area'));
  const opened = await box(about);
  // A window of its own size, as on a desktop, not one that fills the screen.
  expect(opened.height).toBeLessThan(area.height - 100);
  // Narrower than the screen, so that it can move sideways too.
  const corner = { x: opened.x + opened.width - 6, y: opened.y + opened.height + 10 };
  await swipe(page, corner, { x: corner.x - 100, y: corner.y });
  const before = await box(about);
  expect(before.width).toBe(opened.width - 100);
  const grab = { x: before.x + 60, y: before.y + 20 };
  await swipe(page, grab, { x: grab.x + 30, y: grab.y + 120 });
  expect(await box(about)).toMatchObject({ x: before.x + 30, y: before.y + 120 });
  await swipe(page, { x: grab.x + 30, y: grab.y + 120 }, { x: -400, y: -400 });
  expect(await box(about)).toMatchObject({ x: 0, y: 0, width: before.width });
});

test('a finger sizes a window from its corner, even a little outside it', async ({ page }) => {
  const about = frame(page, 'about');
  await swipe(page, { x: 60, y: (await box(about)).y + 20 }, { x: 60, y: 120 });
  const before = await box(about);
  // Inside the right edge, which is the edge of the screen, and below the window.
  const corner = { x: before.x + before.width - 6, y: before.y + before.height + 10 };
  await swipe(page, corner, { x: corner.x - 80, y: corner.y + 60 });
  expect(await box(about)).toMatchObject({
    x: before.x,
    y: before.y,
    width: before.width - 80,
    height: before.height + 60,
  });
});

test('two taps that fill the screen with a window press nothing that comes under the finger', async ({
  page,
}) => {
  await openMusic(page);
  const heard = await listen(page);
  const area = await box(page.locator('.area'));
  const opened = await box(music(page));
  // Wherever the window is, what comes under the finger once it fills the screen is a different part of it.
  for (const lower of [0, 40, 90, 140]) {
    const from = await middle(page, 'music');
    await swipe(page, from, {
      x: from.x,
      y: from.y + opened.y + lower - (await box(music(page))).y,
    });
    const before = await box(music(page));
    await heard();
    await doubleTap(page, await middle(page, 'music'));
    expect(await box(music(page)), `${lower}`).toEqual(area);
    await doubleTap(page, await middle(page, 'music'));
    expect(await box(music(page)), `${lower}`).toEqual(before);
    // The first tap of each pair may be a click on the bar. Nothing else reached the page.
    const events = await heard();
    expect(
      events.filter((event) => !event.endsWith('bar music')),
      `${lower}`,
    ).toEqual([]);
  }
  expect(await received(page)).toEqual([['load', 0]]);
  await expect(page.getByRole('menu')).toHaveCount(0);
});

test('two taps that bring a window back leave the window behind it alone', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.reload();
  await expect(frame(page, 'about')).toBeVisible();
  await shortcut(page, 'music').tap();
  await expect(music(page).locator('.music')).toBeVisible();
  // On a phone on its side it opened filling the screen.
  await control(music(page), 'Restore').tap();
  // Clear of the bar of the window behind.
  const from = await middle(page, 'music');
  await swipe(page, from, { x: from.x + 200, y: from.y });
  const heard = await listen(page);
  const [area, about, opened] = [
    await box(page.locator('.area')),
    await box(frame(page, 'about')),
    await box(music(page)),
  ];
  // Over the bar of the window behind, which the bar of a window that fills the screen covers.
  const over = { x: about.x + 40, y: about.y + 25 };
  expect(over.x).toBeLessThan(opened.x);
  await doubleTap(page, await middle(page, 'music'));
  expect(await box(music(page))).toEqual(area);
  await doubleTap(page, over);
  expect(await box(music(page))).toEqual(opened);
  expect(await box(frame(page, 'about'))).toEqual(about);
  await expect(page.locator('.frame:not([hidden])')).toHaveCount(2);
  expect((await heard()).filter((event) => !event.endsWith('bar music'))).toEqual([]);
});

test('a drag, a long press or two fingers before a tap are not a double tap', async ({ page }) => {
  const about = frame(page, 'about');
  const area = await box(page.locator('.area'));
  const filled = async () => (await box(about)).height === area.height;
  const at = await middle(page, 'about');
  const tapAgain = async (point: Point) => {
    await page.touchscreen.tap(point.x, point.y);
    await page.waitForTimeout(600);
  };
  await swipe(page, at, { x: at.x, y: at.y + 40 });
  await tapAgain({ x: at.x, y: at.y + 40 });
  expect(await filled(), 'a drag').toBe(false);
  const back = await middle(page, 'about');
  await fingers(page, [
    ...steps(back, { x: back.x, y: back.y + 100 }),
    ...steps({ x: back.x, y: back.y + 100 }, back),
  ]);
  await tapAgain(back);
  expect(await filled(), 'a drag that came back').toBe(false);
  await fingers(page, [[back]], 700);
  await tapAgain(back);
  expect(await filled(), 'a long press').toBe(false);
  // A tap where the second of two fingers was.
  const second = { x: back.x + 60, y: back.y };
  await fingers(page, [[back, second]]);
  await tapAgain(second);
  expect(await filled(), 'two fingers').toBe(false);
  await doubleTap(page, back);
  expect(await filled(), 'two taps').toBe(true);
});
