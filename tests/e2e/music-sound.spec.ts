import { expect, test } from '@playwright/test';
import {
  funcs,
  hook,
  key,
  last,
  music,
  mute,
  openMusic,
  playing,
  received,
  from,
  slider,
  songIn,
  start,
  status,
} from './music-helpers.ts';

test('Volume shows what the player reports, and turns the sound on when raised', async ({
  page,
}) => {
  // A player that ends up 5 below what it was asked.
  await openMusic(page, { answer: (n) => n - 5 });
  const volume = slider(page, 'Volume');
  await expect(volume).toHaveAttribute('aria-disabled', 'true');
  await start(page);
  await expect(volume).toHaveAttribute('aria-disabled', 'false');
  await expect(volume).toHaveValue('80');
  await expect(volume).toHaveAttribute('aria-valuetext', '80 percent');
  await volume.focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => last(page)).toEqual({ func: 'setVolume', args: [75], types: ['number'] });
  await expect(volume).toHaveValue('70');
  await expect(volume).toHaveAttribute('aria-valuetext', '70 percent');
  await mute(page).click();
  await expect(mute(page)).toBeChecked();
  await expect(volume).toHaveAttribute('aria-valuetext', 'Muted, 70 percent');
  await volume.focus();
  await page.keyboard.press('ArrowUp');
  await expect.poll(async () => (await funcs(page)).slice(-2)).toEqual(['setVolume', 'unMute']);
  await expect(mute(page)).not.toBeChecked();
});

test('Mute asks the player, and shows the sound off only once the player says so', async ({
  page,
}) => {
  await openMusic(page);
  await expect(mute(page)).toHaveAttribute('aria-disabled', 'true');
  await mute(page).click({ force: true });
  await expect(mute(page)).not.toBeChecked();
  await start(page);
  await hook(page, 'quiet');
  await mute(page).click();
  await expect.poll(() => funcs(page)).toEqual(['mute']);
  await page.waitForTimeout(300);
  // The box is checked by the player's word, never by the press.
  await expect(mute(page)).not.toBeChecked();
  await hook(page, 'report', { muted: true });
  await expect(mute(page)).toBeChecked();
  await expect(mute(page)).toHaveAccessibleName('Mute');
  await mute(page).focus();
  await page.keyboard.press('Space');
  await expect.poll(() => funcs(page)).toEqual(['mute', 'unMute']);
  await page.waitForTimeout(300);
  await expect(mute(page)).toBeChecked();
  await hook(page, 'report', { muted: false });
  await expect(mute(page)).not.toBeChecked();
});

test('the next song gets the volume and the sound the visitor chose, and both stay known', async ({
  page,
}) => {
  await openMusic(page);
  await start(page);
  await slider(page, 'Volume').focus();
  await page.keyboard.press('ArrowDown');
  await mute(page).click();
  await expect(mute(page)).toBeChecked();
  await key(page, 'Next Track').click();
  await expect.poll(() => songIn(page)).toBe(1);
  await expect(status(page)).toHaveText(playing(1));
  await expect(mute(page)).toBeChecked();
  await expect(slider(page, 'Volume')).toHaveAttribute('aria-valuetext', 'Muted, 75 percent');
  await expect
    .poll(async () => (await received(page)).slice(2))
    .toEqual([
      { func: 'loadVideoById', args: from(1), types: ['string', 'number'] },
      { func: 'setVolume', args: [75], types: ['number'] },
      { func: 'mute', args: [], types: [] },
    ]);
});

test('a player that starts without sound says how to turn it on', async ({ page }) => {
  await openMusic(page, { muted: true });
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText('The sound is off. Uncheck Mute to turn it on.');
  await expect(mute(page)).toBeChecked();
  await mute(page).click();
  await expect.poll(() => funcs(page)).toEqual(['playVideo', 'unMute']);
  await expect(status(page)).toHaveText(playing(0));
});

test('where the device sets the loudness itself there is no Volume, and Mute stays', async ({
  page,
}) => {
  await page.addInitScript(() => {
    const { get } = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'volume') ?? {};
    Object.defineProperty(HTMLMediaElement.prototype, 'volume', {
      configurable: true,
      get,
      set() {},
    });
  });
  await openMusic(page);
  await expect(music(page).getByRole('slider', { name: 'Volume' })).toHaveCount(0);
  await expect(mute(page)).toBeVisible();
  await start(page);
  await mute(page).click();
  await expect(mute(page)).toBeChecked();
});
