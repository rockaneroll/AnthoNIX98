import { expect, test, type Page } from '@playwright/test';
import { standIn } from '../support/player.ts';
import {
  builds,
  choose,
  from,
  funcs,
  hook,
  key,
  listen,
  mute,
  music,
  openMusic,
  PLAYER,
  playing,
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
const refusal = (title: string) => `Cannot play here (not allowed on other sites): “${title}”`;
const options = (page: Page) => track(page).locator('option');

test('Play reaches a ready player in the press itself, and nothing else does', async ({ page }) => {
  const built = builds(page);
  await openMusic(page);
  await expect.poll(() => songIn(page)).toBe(0);
  await page.waitForTimeout(500);
  // Said right after the press, before anything else can run: what the player got before it was sent in the press.
  await music(page).evaluate((node) => {
    node.querySelector<HTMLElement>('[aria-label="Play"]')?.click();
    const mark = JSON.stringify({ event: 'command', func: 'mark', args: [] });
    node.querySelector('iframe')?.contentWindow?.postMessage(mark, '*');
  });
  await expect(status(page)).toHaveText(playing(0));
  expect(await funcs(page)).toEqual(['playVideo', 'mark']);
  expect(built).toEqual([0]);
});

test('Play pressed right after quick choices is kept until the player is ready, and only one is built for them', async ({
  page,
}) => {
  const built = builds(page);
  await openMusic(page, { deaf: 5 });
  for (const index of ['3', '1', '2']) await track(page).selectOption(index);
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(`Loading ${third!.title}…`);
  await expect.poll(() => songIn(page)).toBe(2);
  expect(await funcs(page)).toEqual([]);
  await expect(status(page)).toHaveText(playing(2));
  expect(await funcs(page)).toEqual(['playVideo']);
  await page.waitForTimeout(500);
  expect(built).toEqual([0, 2]);
});

test('a song chosen before Play comes in a player of its own, and going back builds none', async ({
  page,
}) => {
  const built = builds(page);
  await openMusic(page);
  await expect.poll(() => songIn(page)).toBe(0);
  for (const index of ['1', '3', '0']) await track(page).selectOption(index);
  await page.waitForTimeout(500);
  expect(built).toEqual([0]);
  for (const index of ['2', '1']) await track(page).selectOption(index);
  await expect.poll(() => songIn(page)).toBe(1);
  // Safari plays nothing in a player that was given another song before it ever played.
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(1));
  expect(await funcs(page)).toEqual(['playVideo']);
  expect(built).toEqual([0, 1]);
});

test('a song chosen after a press that started nothing comes in a player of its own too', async ({
  page,
}) => {
  const built = builds(page);
  await openMusic(page, { hold: true });
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText('Not started yet. Press Play again.', { timeout: 6000 });
  await key(page, 'Next Track').click();
  await expect(status(page)).toHaveText(`Loading ${second!.title}…`);
  await expect.poll(() => songIn(page)).toBe(1);
  expect(built).toEqual([0, 1]);
  // Its press was over before it was ready.
  await expect.poll(() => funcs(page)).toEqual(['playVideo']);
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(1));
});

test('a player that did not load when the window opened is replaced by a new one at Play', async ({
  page,
}) => {
  const built = builds(page);
  await openMusic(page, { silent: true });
  // As long as it is called: from then on nobody waits for it.
  await page.waitForTimeout(5500);
  await page.route(`${PLAYER}/embed/**`, (route) =>
    route.fulfill({ contentType: 'text/html', body: standIn() }),
  );
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(0));
  expect(built).toEqual([0, 0]);
});

test('the tape goes on by itself in one player, each song once, until the round is over', async ({
  page,
}) => {
  const built = builds(page);
  await openMusic(page);
  await start(page, 2);
  const said = await listen(page);
  for (const next of [3, 0, 1]) {
    await hook(page, 'end');
    await shows(page, next, true);
  }
  expect(await sent(page, 'loadVideoById')).toEqual([from(3), from(0), from(1)]);
  expect(await said()).toEqual([playing(3), playing(0), playing(1)]);
  expect(built).toEqual([0, 2]);
  await hook(page, 'end');
  await expect(status(page)).toHaveText('The tape has ended.');
  await expect.poll(() => songIn(page)).toBe(2);
  expect(built).toEqual([0, 2, 2]);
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
  await openMusic(page, { refuses: [second!.youtube, third!.youtube] });
  await start(page);
  await hook(page, 'end');
  await expect(status(page)).toHaveText(playing(3));
  expect(await sent(page, 'loadVideoById')).toEqual([from(1), from(2), from(3)]);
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
  await openMusic(page, { refuses: [second!.youtube] });
  await start(page);
  await key(page, 'Next Track').click();
  await expect(status(page)).toHaveText(refusal(second!.title));
  await page.waitForTimeout(600);
  await expect(status(page)).toHaveText(refusal(second!.title));
  await shows(page, 1, false);
  await expect.poll(() => songIn(page)).toBe(1);
  expect(await sent(page, 'loadVideoById')).toEqual([from(1)]);
  await key(page, 'Next Track').click();
  await expect(status(page)).toHaveText(playing(2));
});

test('a song that said it cannot play before anyone pressed Play says so after the press', async ({
  page,
}) => {
  await openMusic(page, { refuses: [first!.youtube] });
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
  expect(await funcs(page)).toEqual(['playVideo']);
});

test('a round that ends with a song that cannot play is over all the same', async ({ page }) => {
  await openMusic(page, { refuses: [fourth!.youtube] });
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
