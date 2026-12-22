import { expect, test, type Page } from '@playwright/test';
import {
  builds,
  from,
  funcs,
  hook,
  key,
  listen,
  music,
  openMusic,
  playerFrame,
  playing,
  sent,
  songIn,
  start,
  status,
  tracks,
} from './music-helpers.ts';

const [first, second, third] = tracks;
const refusal = (title: string) => `Cannot play here (not allowed on other sites): “${title}”`;

test('after Stop nothing starts by itself, not even past a song that cannot play', async ({
  page,
}) => {
  const built = builds(page);
  await openMusic(page, { refuses: [third!.youtube] });
  await start(page);
  await hook(page, 'end');
  await expect(status(page)).toHaveText(playing(1));
  await key(page, 'Stop').click();
  await key(page, 'Next Track').click();
  await expect.poll(() => songIn(page)).toBe(2);
  // It says that it cannot play, which nobody asked for.
  await page.waitForTimeout(600);
  expect(await funcs(page)).toEqual([]);
  await expect(status(page)).toHaveText('Stopped');
  expect(built).toEqual([0, 1, 2]);
});

test('a song somebody chooses after the tape has moved on stays when it cannot play', async ({
  page,
}) => {
  await openMusic(page, { refuses: [third!.youtube] });
  await start(page);
  await hook(page, 'end');
  await expect(status(page)).toHaveText(playing(1));
  await key(page, 'Next Track').click();
  await expect(status(page)).toHaveText(refusal(third!.title));
  await page.waitForTimeout(300);
  await expect(status(page)).toHaveText(refusal(third!.title));
  expect(await sent(page, 'loadVideoById')).toEqual([from(1), from(2)]);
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
  await hook(page, 'report', { playerState: 3 });
  await hook(page, 'report', { playerState: 2 });
  await expect(status(page)).toHaveText('Paused');
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(1));
});

/** Song one plays, and the player is on its way to song two, where it was paused from outside just now. */
async function pausedOnTheWay(page: Page) {
  await openMusic(page, { hold: true });
  await key(page, 'Play').click();
  await expect(key(page, 'Pause')).toHaveAttribute('aria-disabled', 'false');
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(0));
  await key(page, 'Next Track').click();
  await expect.poll(() => songIn(page)).toBe(1);
  await hook(page, 'report', { playerState: 3 });
  const said = await listen(page);
  await hook(page, 'report', { playerState: 2 });
  return said;
}

test('a pause while a song loads does not hide why the song cannot play', async ({ page }) => {
  await pausedOnTheWay(page);
  await hook(page, 'fail', 150);
  await page.waitForTimeout(500);
  await expect(status(page)).toHaveText(refusal(second!.title));
});

for (const other of ['Next Track', 'Stop'])
  test(`${other} and Play right after a pause while a song loads say no "Paused"`, async ({
    page,
  }) => {
    const said = await pausedOnTheWay(page);
    await hook(page, 'quiet');
    await music(page).evaluate((node, other) => {
      for (const name of [other, 'Play'])
        node.querySelector<HTMLElement>(`[aria-label="${name}"]`)?.click();
    }, other);
    await page.waitForTimeout(500);
    expect((await said()).at(-1)).toMatch(/^Loading /);
    expect(await said()).not.toContain('Paused');
  });

test('Play, then away and back before the player is ready, still says what plays', async ({
  page,
}) => {
  await openMusic(page, { hold: true, deaf: 3 });
  const calls = () =>
    playerFrame(page)?.evaluate(() => (window as unknown as { calls: number }).calls);
  // The player answers the next call, a quarter of a second later: before the choices have settled.
  await expect.poll(calls, { intervals: [20] }).toBe(3);
  await music(page).evaluate((node) => {
    for (const name of ['Play', 'Next Track', 'Previous Track'])
      node.querySelector<HTMLElement>(`[aria-label="${name}"]`)?.click();
  });
  await expect(status(page)).toHaveText(playing(0));
  expect(await funcs(page)).toEqual(['playVideo', 'playVideo']);
});

test('when a player stays with the song it was to leave, Play shows that song', async ({
  page,
}) => {
  await openMusic(page);
  await start(page);
  await hook(page, 'quiet');
  await key(page, 'Next Track').click();
  await expect(status(page)).toHaveText(`Loading ${second!.title}…`);
  await expect.poll(() => sent(page, 'loadVideoById')).toEqual([from(1)]);
  await hook(page, 'report', { volume: 80 });
  await expect(status(page)).toHaveText('Not started yet. Press Play again.', { timeout: 6000 });
  const still = { videoData: { video_id: first!.youtube }, playerState: 1 };
  await hook(page, 'report', still);
  await page.waitForTimeout(200);
  await expect(status(page)).toHaveText('Not started yet. Press Play again.');
  await key(page, 'Play').click();
  await expect.poll(() => funcs(page)).toEqual(['loadVideoById', 'playVideo']);
  await hook(page, 'report', still);
  await expect(status(page)).toHaveText(playing(0));
});

test('a player that never answers is called for five seconds, and then no more', async ({
  page,
}) => {
  await openMusic(page, { silent: true });
  const calls = () =>
    playerFrame(page)?.evaluate(() => (window as unknown as { calls: number }).calls);
  await expect.poll(calls, { timeout: 8000 }).toBe(20);
  await page.waitForTimeout(700);
  expect(await calls()).toBe(20);
  await expect(status(page)).toHaveText('Ready');
});
