import { expect, test } from '@playwright/test';
import {
  hook,
  key,
  music,
  openMusic,
  playing,
  received,
  report,
  sent,
  songIn,
  start,
  status,
  tracks,
} from './music-helpers.ts';

const [, second, third] = tracks;
const refusal = (title: string) =>
  `Cannot play here (missing, or a kind this browser cannot play): “${title}”`;

test('after Stop nothing starts by itself, not even past a song that cannot play', async ({
  page,
}) => {
  await openMusic(page);
  await start(page);
  await hook(page, 'end');
  await expect(status(page)).toHaveText(playing(1));
  await key(page, 'Stop').click();
  await key(page, 'Next Track').click();
  await expect.poll(() => songIn(page)).toBe(2);
  await hook(page, 'fail', 4);
  // It says that it cannot play, which nobody asked for.
  await page.waitForTimeout(600);
  expect(await received(page)).toEqual([['load', 1], ['play'], ['load', 1], ['load', 2]]);
  await expect(status(page)).toHaveText('Stopped');
});

test('a song somebody chooses after the tape has moved on stays when it cannot play', async ({
  page,
}) => {
  await openMusic(page, { refuses: [third!.file] });
  await start(page);
  await hook(page, 'end');
  await expect(status(page)).toHaveText(playing(1));
  await key(page, 'Next Track').click();
  await expect(status(page)).toHaveText(refusal(third!.title));
  await page.waitForTimeout(300);
  await expect(status(page)).toHaveText(refusal(third!.title));
  expect(await sent(page, 'load')).toEqual([1, 2]);
});

test('a pause while a song loads that lasts is shown, and Play goes on from it', async ({
  page,
}) => {
  await openMusic(page, { hold: true });
  await key(page, 'Play').click();
  await expect(key(page, 'Pause')).toHaveAttribute('aria-disabled', 'false');
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(0));
  await key(page, 'Next Track').click();
  await expect.poll(() => songIn(page)).toBe(1);
  // As a media key on the keyboard would.
  await report(page, { ready: 0, paused: false }, 'waiting');
  await report(page, { paused: true }, 'pause');
  await expect(status(page)).toHaveText('Paused');
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(1));
});

test('a pause while a song loads does not hide why the song cannot play', async ({ page }) => {
  await openMusic(page);
  await start(page);
  await hook(page, 'quiet');
  await key(page, 'Next Track').click();
  await expect.poll(() => songIn(page)).toBe(1);
  await report(page, { ready: 0, paused: false }, 'waiting');
  await report(page, { paused: true }, 'pause');
  await expect(status(page)).toHaveText('Paused');
  await hook(page, 'fail', 4);
  await page.waitForTimeout(500);
  await expect(status(page)).toHaveText(refusal(second!.title));
});

test('Play, then away and back before the player is ready, still says what plays', async ({
  page,
}) => {
  await openMusic(page);
  // In one go, so the player has not said a word yet and the choices have not settled.
  await music(page).evaluate((node) => {
    for (const name of ['Play', 'Next Track', 'Previous Track'])
      node.querySelector<HTMLElement>(`[aria-label="${name}"]`)?.click();
  });
  await expect(status(page)).toHaveText(playing(0));
  await page.waitForTimeout(500);
  await expect(status(page)).toHaveText(playing(0));
  expect(await sent(page, 'load')).not.toContain(1);
});
