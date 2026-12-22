import { expect, test } from '@playwright/test';
import { control, task } from './helpers.ts';
import {
  choose,
  digits,
  field,
  funcs,
  hook,
  key,
  music,
  number,
  openMusic,
  players,
  playing,
  received,
  report,
  shows,
  songIn,
  start,
  status,
  title,
  track,
  tracks,
} from './music-helpers.ts';

const [first] = tracks;

test('nothing plays until Play is pressed, and the songs are text', async ({ page }) => {
  const asked: string[] = [];
  page.on('request', (request) => asked.push(request.url()));
  await openMusic(page);
  const window = music(page);
  for (const { title } of tracks) await expect(window).toContainText(title);
  await expect(track(page).locator('option')).toHaveText(tracks.map(({ title }) => title));
  await expect(window.locator('b')).toHaveCount(0);
  await expect(window.locator('a')).toHaveCount(0);
  // Not a word about where the songs come from until somebody asks: not in the text, a label or a tooltip.
  const words = await window.evaluate((node) =>
    [
      (node as HTMLElement).innerText,
      ...[...node.querySelectorAll('*')].flatMap((child) => [
        child.getAttribute('aria-label') ?? '',
        child.getAttribute('title') ?? '',
      ]),
    ].join('\n'),
  );
  expect(words).not.toMatch(/this site|the shelf|\.wav|credit/i);
  await page.waitForTimeout(500);
  // The player is there with the first song, and has been told nothing else.
  expect(await received(page)).toEqual([['load', 0]]);
  expect(asked.filter((url) => url.includes('/music/'))).toEqual([]);
  await expect(status(page)).toHaveText('Ready');
});

test('before anything plays, the track keys, the Track list, Continuous Play and the time modes play nothing', async ({
  page,
}) => {
  await openMusic(page);
  await shows(page, 0, false);
  await expect(field(page, 'Title')).toHaveValue(title);
  await key(page, 'Next Track').click();
  await shows(page, 1, false);
  await key(page, 'Previous Track').click();
  await key(page, 'Previous Track').click();
  await shows(page, 3, false);
  await track(page).selectOption('2');
  await shows(page, 2, false);
  await choose(page, 'Options', 'Continuous Play');
  await music(page).getByRole('menuitem', { name: 'Options', exact: true }).click();
  await expect(
    music(page).getByRole('menuitemcheckbox', { name: 'Continuous Play' }),
  ).toHaveAttribute('aria-checked', 'true');
  await page.keyboard.press('Escape');
  await key(page, 'Track Time Elapsed').click();
  await expect(key(page, 'Track Time Remaining')).toBeVisible();
  // Nothing has said how long the song is, so nothing is known to be left of it.
  await expect(digits(page)).toHaveText('--:--');
  await expect(digits(page)).toHaveAttribute('data-soft', '');
  await expect(number(page)).toHaveText('[03]');
  await expect(status(page)).toHaveText('Ready');
  // The one player has the song that is shown, ready and silent: a press must find it there.
  await expect.poll(() => songIn(page)).toBe(2);
  await page.waitForTimeout(500);
  // The last song is of another source: the player before it is silenced, and so is its own after it.
  expect(await received(page)).toEqual([
    ['load', 0],
    ['load', 1],
    ['load', 0],
    ['pause'],
    ['load', 3],
    ['pause'],
    ['load', 2],
  ]);
  await expect(status(page)).toHaveText('Ready');
});

test('pressing Play plays the song, and the rest of the tape follows in the same player', async ({
  page,
}, info) => {
  await openMusic(page);
  await key(page, 'Play').click();
  await shows(page, 0, true);
  await expect(status(page)).toHaveText(playing(0));
  await expect(music(page).getByRole('link')).toHaveCount(0);
  await page.screenshot({ path: `test-results/screens/${info.project.name}-music.png` });

  // At its end the same player gets the next song, once: a phone lets no other one start by itself.
  await hook(page, 'end');
  await shows(page, 1, true);
  expect(await received(page)).toEqual([['load', 0], ['play'], ['load', 1], ['play']]);
  expect(await players(page)).toBe(1);
});

test('a song that fails while playing marks no other song as playing', async ({ page }) => {
  await openMusic(page);
  await start(page);
  await hook(page, 'fail');
  await page.waitForTimeout(300);
  // The song that failed is shown, but not lit, and Play is there to try it again.
  await shows(page, 0, false);
  await expect(number(page)).toHaveAttribute('data-soft', '');
  expect(await received(page)).toEqual([]);
});

test('a song that cannot play here says why, and nothing is shown as playing until one does', async ({
  page,
}) => {
  await openMusic(page);
  await start(page);
  await hook(page, 'fail', 3);
  await expect(status(page)).toHaveText(
    `Cannot play here (the file is damaged): “${first!.title}”`,
  );
  await expect(music(page).getByRole('link')).toHaveCount(0);
  await expect(track(page).locator('option').first()).toHaveText(
    `${first!.title} (cannot play here)`,
  );
  // A song somebody chose is not passed over, and nothing is lit until another one plays.
  expect(await received(page)).toEqual([]);
  await hook(page, 'quiet');
  await key(page, 'Next Track').click();
  await expect.poll(() => songIn(page)).toBe(1);
  await page.waitForTimeout(300);
  await shows(page, 1, false);
  await expect(number(page)).toHaveAttribute('data-soft', '');
  await report(page, { ready: 4, paused: false }, 'playing');
  await shows(page, 1, true);
});

test('closing the window stops the player for good', async ({ page }) => {
  await openMusic(page);
  await start(page);
  await control(music(page), 'Close').click();
  await expect(music(page)).toHaveCount(0);
  await expect.poll(() => players(page)).toBe(0);
});

test('the window fits as it opens, whichever song is shown', async ({ page }) => {
  await openMusic(page);
  const fits = async (when: string) => {
    for (const part of ['.frame__body', '.music', '.music__deck']) {
      const [down, across] = await music(page)
        .locator(part)
        .evaluate((node) => [
          node.scrollHeight - node.clientHeight,
          node.scrollWidth - node.clientWidth,
        ]);
      expect(down, `${when}: ${part} scrolls down`).toBeLessThanOrEqual(0);
      expect(across, `${when}: ${part} scrolls across`).toBeLessThanOrEqual(0);
    }
  };
  for (const [index, { title }] of tracks.entries()) {
    await shows(page, index, false);
    await fits(title);
    await key(page, 'Next Track').click();
  }
});

test('minimising or covering the window keeps the music playing', async ({ page }, info) => {
  await openMusic(page);
  await start(page);
  await control(music(page), 'Minimise').click();
  await page.waitForTimeout(1000);
  // Out of sight, so found by its class: a minimised window is hidden from screen readers too.
  await expect(music(page).locator('.music__status')).toHaveText(playing(0));
  await task(page, 'music').click();
  await expect(status(page)).toHaveText(playing(0));
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('menuitem', { name: 'About' }).click();
  if (info.project.name !== 'mobile')
    await control(page.locator('[data-window="about"]'), 'Maximise').click();
  await page.waitForTimeout(1000);
  await expect(music(page).locator('.music__status')).toHaveText(playing(0));
  expect(await funcs(page)).not.toContain('pause');
});

test('the player is never seen and never reached with the keyboard', async ({ page }) => {
  await openMusic(page);
  await start(page);
  // It is not on the page at all.
  await expect(page.locator('audio, video, iframe, embed, object')).toHaveCount(0);
  await key(page, 'Track Time Elapsed').focus();
  const reached: (string | null)[] = [];
  for (let i = 0; i < 16; i++) {
    await page.keyboard.press('Tab');
    reached.push(await page.evaluate(() => document.activeElement?.tagName ?? null));
  }
  expect(
    reached.filter((name) => !['BUTTON', 'INPUT', 'SELECT', 'BODY'].includes(name ?? '')),
  ).toEqual([]);
});
