import { expect, test, type Page } from '@playwright/test';
import { control } from './helpers.ts';
import {
  digits,
  key,
  music,
  mute,
  openWindow,
  playing,
  slider,
  status,
  track,
  tracks,
} from './music-helpers.ts';

/** A WAV file of a soft tone this long. */
function wav(seconds: number): Buffer {
  const rate = 8000;
  const samples = Math.round(seconds * rate);
  const head = Buffer.alloc(44);
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + samples, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(1, 22);
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate, 28);
  head.writeUInt16LE(1, 32);
  head.writeUInt16LE(8, 34);
  head.write('data', 36);
  head.writeUInt32LE(samples, 40);
  const tone = Uint8Array.from({ length: samples }, (_, at) => 128 + 20 * Math.sin(at / 3));
  return Buffer.concat([head, tone]);
}

/**
 * The browser's own player, with songs this many seconds long; one that is not named here is missing. Gives every file
 * that was asked for, once. The players it makes are in `window.made`, to be looked at only.
 */
async function openWith(page: Page, songs: Readonly<Record<string, number>>) {
  const asked = new Set<string>();
  await page.route('**/music/**', async (route) => {
    const file = decodeURIComponent(new URL(route.request().url()).pathname.split('/music/')[1]!);
    asked.add(file);
    if (!songs[file]) return route.fulfill({ status: 404, body: '' });
    const whole = wav(songs[file]);
    // Safari asks for the first two bytes before anything else, and refuses more than it asked for.
    const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers()['range'] ?? '');
    const from = Number(range?.[1] ?? 0);
    const to = Math.min(Number(range?.[2] || Infinity), whole.length - 1);
    return route.fulfill({
      status: 206,
      contentType: 'audio/wav',
      headers: {
        'accept-ranges': 'bytes',
        'content-range': `bytes ${from}-${to}/${whole.length}`,
      },
      body: whole.subarray(from, to + 1),
    });
  });
  await page.addInitScript(() => {
    const made: HTMLAudioElement[] = [];
    const Real = window.Audio;
    Object.assign(window, {
      made,
      Audio: function () {
        const audio = new Real();
        made.push(audio);
        return audio;
      },
    });
  });
  await openWindow(page);
  return asked;
}

/** What the player of the song says of itself: the first one made only tries out the loudness. */
const player = (page: Page, at = 1) =>
  page.evaluate((at) => {
    const { paused, muted, volume, currentTime } = (
      window as unknown as { made: HTMLAudioElement[] }
    ).made[at]!;
    const src = (window as unknown as { made: HTMLAudioElement[] }).made[at]!.getAttribute('src');
    return { paused, muted, volume, currentTime, src };
  }, at);

/** What the lock screen of a phone and the media keys of a computer call the song, or null. */
const announced = (page: Page) =>
  page.evaluate(() => {
    const { metadata } = navigator.mediaSession;
    return metadata && [metadata.title, metadata.artist];
  });

const [first, second, third] = tracks.map(({ file }) => file);
const refusal = (index: number) =>
  `Cannot play here (missing, or a kind this browser cannot play): “${tracks[index]!.title}”`;

test('files play one after another from Play to the end of the tape, and none is fetched before Play', async ({
  page,
}) => {
  const origins = new Set<string>();
  page.on('request', (request) => origins.add(new URL(request.url()).origin));
  const asked = await openWith(page, {
    [first!]: 1.5,
    [second!]: 1.5,
    [third!]: 1.5,
    'shelf/breakwater.wav': 1.5,
  });
  await page.waitForTimeout(500);
  expect([...asked]).toEqual([]);
  await key(page, 'Play').click();
  // The last one is of another source, with an address of its own.
  for (const index of [0, 1, 2, 3])
    await expect(status(page)).toHaveText(playing(index), { timeout: 8000 });
  await expect(status(page)).toHaveText('The tape has ended.', { timeout: 8000 });
  expect([...asked]).toEqual([first, second, third, 'shelf/breakwater.wav']);
  // The site's own address, and no other.
  expect([...origins]).toEqual([new URL(page.url()).origin]);
});

test('a missing file is passed over when the tape comes to it, and says why when it is chosen', async ({
  page,
}) => {
  await openWith(page, { [first!]: 1, [third!]: 60 });
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(2), { timeout: 8000 });
  await expect(track(page).locator('option').nth(1)).toHaveText(
    `${tracks[1]!.title} (cannot play here)`,
  );
  await track(page).selectOption('1');
  await expect(status(page)).toHaveText(refusal(1));
  await page.waitForTimeout(500);
  await expect(status(page)).toHaveText(refusal(1));
  // And the next one plays as if nothing had happened.
  await key(page, 'Next Track').click();
  await expect(status(page)).toHaveText(playing(2));
});

test('Mute and Volume used on a song that cannot play hold for the next one, and the window shows them', async ({
  page,
}) => {
  await openWith(page, { [first!]: 60 });
  await track(page).selectOption('1');
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(refusal(1));
  await slider(page, 'Volume').focus();
  await page.keyboard.press('ArrowDown');
  await mute(page).click();
  await expect(mute(page)).toBeChecked();
  await key(page, 'Previous Track').click();
  await expect(digits(page)).toHaveText(/^00:0[1-9]$/);
  const { muted, volume } = await player(page);
  expect([muted, volume]).toEqual([true, expect.closeTo(0.95)]);
  await expect(mute(page)).toBeChecked();
  await expect(slider(page, 'Volume')).toHaveAttribute('aria-valuetext', 'Muted, 95 percent');
  await mute(page).click();
  await expect(mute(page)).not.toBeChecked();
  expect((await player(page)).muted).toBe(false);
});

test('Pause, Skip, Volume, Mute and Stop do what they say to the browser’s player, and closing silences it', async ({
  page,
}) => {
  await openWith(page, { [first!]: 60 });
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(0));
  await key(page, 'Pause').click();
  await expect(status(page)).toHaveText('Paused');
  const { paused, currentTime } = await player(page);
  expect(paused).toBe(true);
  await key(page, 'Skip Forwards (10 seconds)').click();
  await expect.poll(async () => (await player(page)).currentTime - currentTime).toBeCloseTo(10, 0);
  await expect(digits(page)).toHaveText(/^00:1[0-2]$/);
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(0));
  await slider(page, 'Volume').focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(async () => (await player(page)).volume).toBeCloseTo(0.95);
  await expect(slider(page, 'Volume')).toHaveAttribute('aria-valuetext', '95 percent');
  await mute(page).click();
  await expect(mute(page)).toBeChecked();
  expect((await player(page)).muted).toBe(true);
  await key(page, 'Stop').click();
  await expect(status(page)).toHaveText('Stopped');
  await expect(digits(page)).toHaveText('00:00');
  expect(await player(page)).toMatchObject({ paused: true, currentTime: 0 });
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(0));
  expect((await player(page)).paused).toBe(false);
  await control(music(page), 'Close').click();
  await expect(music(page)).toHaveCount(0);
  expect(await player(page)).toMatchObject({ paused: true, src: null });
});

test('the phone’s lock screen and the media keys name the song that plays, and no other', async ({
  page,
}) => {
  await openWith(page, { [first!]: 1.5, [second!]: 60 });
  expect(await announced(page)).toBeNull();
  await key(page, 'Play').click();
  for (const index of [0, 1]) {
    await expect(status(page)).toHaveText(playing(index), { timeout: 8000 });
    expect(await announced(page)).toEqual([tracks[index]!.title, tracks[index]!.artist]);
  }
  await key(page, 'Stop').click();
  expect(await announced(page)).toBeNull();
  await key(page, 'Play').click();
  await expect.poll(() => announced(page)).not.toBeNull();
  await control(music(page), 'Close').click();
  expect(await announced(page)).toBeNull();
});
