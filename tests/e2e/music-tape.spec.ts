import { expect, test, type Page } from '@playwright/test';
import type { StandIn } from '../support/player.ts';
import {
  choose,
  funcs,
  hook,
  key,
  listen,
  mute,
  music,
  openMusic,
  playing,
  received,
  sent,
  shows,
  slider,
  songIn,
  start,
  status,
  track,
  tracks,
} from './music-helpers.ts';

const [first, second, third, fourth] = tracks;
const refusal = (title: string) =>
  `Cannot play here (missing, or a kind this browser cannot play): “${title}”`;
const options = (page: Page) => track(page).locator('option');

test('Play reaches a ready player in the press itself, and nothing else does', async ({ page }) => {
  await openMusic(page);
  await page.waitForTimeout(500);
  // Read right after the press, before anything else can run: a browser plays only what was asked in the press.
  const asked = await music(page).evaluate((node) => {
    node.querySelector<HTMLElement>('[aria-label="Play"]')?.click();
    return [...(window as unknown as { player: StandIn }).player.received];
  });
  expect(asked).toEqual([['load', first!.file], ['play']]);
  await expect(status(page)).toHaveText(playing(0));
  expect(await received(page)).toEqual([['load', 0], ['play']]);
});

test('Play pressed right after quick choices plays the last of them, and no other', async ({
  page,
}) => {
  await openMusic(page);
  const said = await listen(page);
  for (const index of ['3', '1', '2']) await track(page).selectOption(index);
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(2));
  await page.waitForTimeout(500);
  expect(await said()).toEqual([`Loading ${third!.title}…`, playing(2)]);
  expect((await funcs(page)).filter((name) => name === 'play')).toEqual(['play']);
  expect(await songIn(page)).toBe(2);
});

test('the tape goes on by itself in one player, each song once, until the round is over', async ({
  page,
}) => {
  await openMusic(page);
  await start(page, 2);
  const said = await listen(page);
  for (const next of [3, 0, 1]) {
    await hook(page, 'end');
    await shows(page, next, true);
  }
  expect(await sent(page, 'load')).toEqual([3, 0, 1]);
  expect((await said()).filter((words) => !words.startsWith('Loading'))).toEqual(
    [3, 0, 1].map(playing),
  );
  await hook(page, 'end');
  await expect(status(page)).toHaveText('The tape has ended.');
  await expect.poll(() => songIn(page)).toBe(2);
  expect((await received(page)).at(-1)).toEqual(['load', 2]);
});

test('on the way to another song the window says no "Paused", and Pause works at once', async ({
  page,
}) => {
  await openMusic(page, { hold: true });
  await key(page, 'Play').click();
  await expect(key(page, 'Pause')).toHaveAttribute('aria-disabled', 'false');
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(0));
  const said = await listen(page);
  await key(page, 'Next Track').click();
  await expect(status(page)).toHaveText(`Loading ${second!.title}…`);
  await expect.poll(() => songIn(page)).toBe(1);
  await page.waitForTimeout(300);
  expect(await said()).toEqual([`Loading ${second!.title}…`]);
  await key(page, 'Pause').click();
  await expect(status(page)).toHaveText('Paused');
});

test('a song that cannot play is passed over when the tape comes to it, and marked in the list', async ({
  page,
}) => {
  await openMusic(page, { refuses: [second!.file, third!.file] });
  await start(page);
  await hook(page, 'end');
  await expect(status(page)).toHaveText(playing(3));
  expect(await sent(page, 'load')).toEqual([1, 2, 3]);
  await expect(options(page)).toHaveText([
    first!.title,
    `${second!.title} (cannot play here)`,
    `${third!.title} (cannot play here)`,
    fourth!.title,
  ]);
  await expect(slider(page, 'Volume')).toHaveAttribute('aria-valuetext', '80 percent');
  await expect(mute(page)).toHaveAttribute('aria-disabled', 'false');
});

test('a song somebody chooses that cannot play stays, and says why', async ({ page }) => {
  await openMusic(page, { refuses: [second!.file] });
  await start(page);
  await key(page, 'Next Track').click();
  await expect(status(page)).toHaveText(refusal(second!.title));
  await page.waitForTimeout(600);
  await expect(status(page)).toHaveText(refusal(second!.title));
  await shows(page, 1, false);
  await expect.poll(() => songIn(page)).toBe(1);
  expect(await sent(page, 'load')).toEqual([1]);
  await key(page, 'Next Track').click();
  await expect(status(page)).toHaveText(playing(2));
});

test('a song that said it cannot play before anyone pressed Play says so after the press', async ({
  page,
}) => {
  await openMusic(page, { refuses: [first!.file] });
  await hook(page, 'fail', 4);
  await page.waitForTimeout(500);
  // Nobody asked for it yet.
  await expect(status(page)).toHaveText('Ready');
  await expect(options(page).first()).toHaveText(first!.title);
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(refusal(first!.title));
  await expect(options(page).first()).toHaveText(`${first!.title} (cannot play here)`);
  await key(page, 'Next Track').click();
  await expect(status(page)).toHaveText(playing(1));
  await expect.poll(() => songIn(page)).toBe(1);
  // It was tried again at Play.
  expect(await sent(page, 'load')).toEqual([0, 0, 1]);
});

test('a round that ends with a song that cannot play is over all the same', async ({ page }) => {
  await openMusic(page, { refuses: [fourth!.file] });
  await start(page, 2);
  // Songs three, one and two play; the round began with the third, so the fourth is passed over.
  await hook(page, 'end');
  await expect(status(page)).toHaveText(playing(0));
  await key(page, 'Stop').click();
  await start(page);
  for (const next of [1, 2]) {
    await hook(page, 'end');
    await expect(status(page)).toHaveText(playing(next));
  }
  await hook(page, 'end');
  await expect(status(page)).toHaveText('The tape has ended.');
  await expect(options(page).last()).toHaveText(`${fourth!.title} (cannot play here)`);
  await choose(page, 'Options', 'Continuous Play');
  await start(page);
  for (const next of [1, 2, 0]) {
    await hook(page, 'end');
    await expect(status(page)).toHaveText(playing(next));
  }
});
