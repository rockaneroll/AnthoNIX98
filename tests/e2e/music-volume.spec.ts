import { expect, test, type Page } from '@playwright/test';
import type { StandIn } from '../support/player.ts';
import { box } from './helpers.ts';
import {
  forget,
  key,
  openMusic,
  playing,
  report,
  sent as sentTo,
  slider,
  start,
  status,
} from './music-helpers.ts';

const sent = (page: Page) => sentTo(page, 'volume');
/** Waits, to the frame, until the player was sent a volume. */
const sentOne = (page: Page) =>
  page.waitForFunction(
    () =>
      (window as unknown as { player: StandIn }).player.received.some(
        ([name]) => name === 'volume',
      ),
    undefined,
    { polling: 'raf' },
  );

type Step = readonly ['ArrowDown' | 'ArrowUp', number];

/**
 * Key presses that change direction while the player reports each volume 400 ms late. A late report of an earlier step
 * can equal the volume asked for last; it must not end the wait, or the next report moves the thumb back.
 */
const CASES: readonly (readonly [string, readonly Step[]])[] = [
  [
    'down, up, down, up, up',
    [
      ['ArrowDown', 100],
      ['ArrowUp', 100],
      ['ArrowDown', 250],
      ['ArrowUp', 250],
      ['ArrowUp', 0],
    ],
  ],
  [
    'down, up, down, up, up, quicker',
    [
      ['ArrowDown', 150],
      ['ArrowUp', 60],
      ['ArrowDown', 240],
      ['ArrowUp', 240],
      ['ArrowUp', 0],
    ],
  ],
  [
    'down, up, down, up, up, up',
    [
      ['ArrowDown', 100],
      ['ArrowUp', 100],
      ['ArrowDown', 230],
      ['ArrowUp', 250],
      ['ArrowUp', 250],
      ['ArrowUp', 0],
    ],
  ],
  [
    'down, up, down',
    [
      ['ArrowDown', 100],
      ['ArrowUp', 100],
      ['ArrowDown', 0],
    ],
  ],
];

/** Keeps every value the thumb takes, from a key or from the window, also one that is gone before the next picture. */
async function watch(page: Page) {
  await slider(page, 'Volume').evaluate((node: HTMLInputElement) => {
    const seen = [node.valueAsNumber];
    Object.assign(window, { seen });
    const look = () => {
      if (seen.at(-1) !== node.valueAsNumber) seen.push(node.valueAsNumber);
    };
    node.addEventListener('input', look, { capture: true });
    for (const name of ['value', 'valueAsNumber'] as const) {
      const { get, set } = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, name)!;
      Object.defineProperty(node, name, {
        get: () => get!.call(node) as unknown,
        set(value) {
          set!.call(node, value);
          look();
        },
      });
    }
  });
}
const seenOf = (page: Page) => page.evaluate(() => (window as unknown as { seen: number[] }).seen);

/** Presses the keys in turn from `from`, and gives the volumes they ask for. */
async function press(page: Page, steps: readonly Step[], from: number) {
  const want: number[] = [];
  let value = from;
  for (const [name, pause] of steps) {
    await page.keyboard.press(name);
    value += name === 'ArrowUp' ? 5 : -5;
    want.push(value);
    await page.waitForTimeout(pause);
  }
  return { want, value };
}

for (const [name, steps] of CASES) {
  test(`Volume keys that change direction while the player is slow all count: ${name}`, async ({
    page,
  }) => {
    await openMusic(page, { slow: 400 });
    await start(page);
    const volume = slider(page, 'Volume');
    await expect(volume).toHaveValue('80');
    await volume.focus();
    await watch(page);
    const { want, value } = await press(page, steps, 80);
    // Every report is in by now, and the wait has ended.
    await page.waitForTimeout(1400);
    expect(await sent(page)).toEqual(want);
    await expect(volume).toHaveAttribute('aria-valuetext', `${value} percent`);
    await expect(volume).toHaveValue(String(value));
    // The thumb went only where a key put it.
    expect(await seenOf(page)).toEqual([80, ...want]);
  });
}

const down: Step = ['ArrowDown', 100];
const up: Step = ['ArrowUp', 100];
/** Keys before Stop, and keys pressed as soon as the player has been sent the volume again. */
const AGAIN: readonly (readonly [string, readonly Step[], readonly Step[]])[] = [
  ['down, down, then down, down', [down, down], [down, down]],
  ['down, up, then down, up, down', [down, up], [down, up, down]],
];

for (const [name, before, after] of AGAIN) {
  test(`after Stop and Play, the volume sent again is waited for too: ${name}`, async ({
    page,
  }) => {
    await openMusic(page, { slow: 400 });
    await start(page);
    const volume = slider(page, 'Volume');
    await volume.focus();
    const first = await press(page, before, 80);
    await page.waitForTimeout(1400);
    await expect(volume).toHaveAttribute('aria-valuetext', `${first.value} percent`);
    await key(page, 'Stop').click();
    await forget(page);
    await key(page, 'Play').click();
    await volume.focus();
    // The player has answered, and the visitor's volume has gone to it again.
    await sentOne(page);
    await watch(page);
    const from = await volume.evaluate((node: HTMLInputElement) => node.valueAsNumber);
    const { want, value } = await press(page, after, from);
    await page.waitForTimeout(1400);
    await expect(status(page)).toHaveText(playing(0));
    expect(await sent(page)).toEqual([first.value, ...want]);
    await expect(volume).toHaveAttribute('aria-valuetext', `${value} percent`);
    // The thumb went only where a key put it, though the volume sent again is said back late.
    expect(await seenOf(page)).toEqual([from, ...want]);
  });
}

test('a key pressed as the player answers again counts, though it asks for the volume sent just before', async ({
  page,
}) => {
  await openMusic(page, { slow: 400 });
  await start(page);
  const volume = slider(page, 'Volume');
  await volume.focus();
  await page.keyboard.press('ArrowDown');
  expect(await sent(page)).toEqual([75]);
  await forget(page);
  // Stop and Play at once, by script, so that the keyboard stays on the slider.
  for (const name of ['Stop', 'Play'])
    await key(page, name).evaluate((button: HTMLElement) => button.click());
  await sentOne(page);
  // The player still says 80 and is sent 75 again; Down from 80 asks for 75 too, inside 150 ms of the last send.
  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(1400);
  expect(await sent(page)).toEqual([75, 75]);
  await expect(volume).toHaveAttribute('aria-valuetext', '75 percent');
  await expect(volume).toHaveValue('75');
});

test('a key let go while a mouse or finger holds the thumb leaves it there', async ({ page }) => {
  await openMusic(page);
  await start(page);
  const volume = slider(page, 'Volume');
  const { x, y, width, height } = await box(volume);
  await page.mouse.move(x + width / 2, y + height / 2);
  await page.mouse.down();
  await expect(volume).not.toHaveValue('80');
  const held = await volume.inputValue();
  await expect.poll(() => sent(page)).toEqual([Number(held)]);
  // The player has said it back by now, so that nothing but the hand keeps the thumb.
  await page.waitForTimeout(300);
  await page.keyboard.press('Shift');
  await report(page, { volume: 20 }, 'volumechange');
  await page.waitForTimeout(300);
  await expect(volume).toHaveValue(held);
  await page.mouse.up();
  await expect(volume).toHaveValue('20');
});
