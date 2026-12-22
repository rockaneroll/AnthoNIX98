import { expect, test } from '@playwright/test';
import {
  hook,
  key,
  last,
  music,
  mute,
  openMusic,
  playing,
  received,
  report,
  slider,
  start,
  status,
  track,
} from './music-helpers.ts';

test('Volume shows what the player reports, and turns the sound on when raised', async ({
  page,
}) => {
  // A player that ends up 5 below what it was asked.
  await openMusic(page, { lower: 5 });
  const volume = slider(page, 'Volume');
  await expect(volume).toHaveAttribute('aria-disabled', 'true');
  await start(page);
  await expect(volume).toHaveAttribute('aria-disabled', 'false');
  await expect(volume).toHaveValue('80');
  await expect(volume).toHaveAttribute('aria-valuetext', '80 percent');
  await volume.focus();
  await page.keyboard.press('ArrowDown');
  await expect.poll(() => last(page)).toEqual(['volume', 75]);
  await expect(volume).toHaveValue('70');
  await expect(volume).toHaveAttribute('aria-valuetext', '70 percent');
  await mute(page).click();
  await expect(mute(page)).toBeChecked();
  await expect(volume).toHaveAttribute('aria-valuetext', 'Muted, 70 percent');
  await volume.focus();
  await page.keyboard.press('ArrowUp');
  await expect
    .poll(async () => (await received(page)).slice(-2))
    .toEqual([
      ['volume', 75],
      ['mute', false],
    ]);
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
  await expect.poll(() => received(page)).toEqual([['mute', true]]);
  await page.waitForTimeout(300);
  // The box is checked by the player's word, never by the press.
  await expect(mute(page)).not.toBeChecked();
  await report(page, { muted: true }, 'volumechange');
  await expect(mute(page)).toBeChecked();
  await expect(mute(page)).toHaveAccessibleName('Mute');
  await mute(page).focus();
  await page.keyboard.press('Space');
  await expect
    .poll(() => received(page))
    .toEqual([
      ['mute', true],
      ['mute', false],
    ]);
  await page.waitForTimeout(300);
  await expect(mute(page)).toBeChecked();
  await report(page, { muted: false }, 'volumechange');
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
  // The same player, and then the one of another source, which knows nothing of the visitor.
  for (const index of [1, 3]) {
    await track(page).selectOption(String(index));
    await expect(status(page)).toHaveText(playing(index));
    await expect(mute(page)).toBeChecked();
    await expect(slider(page, 'Volume')).toHaveAttribute('aria-valuetext', 'Muted, 75 percent');
    const after = (await received(page)).slice(-6);
    expect(after).toContainEqual(['load', index]);
    expect(after).toContainEqual(['volume', 75]);
    expect(after).toContainEqual(['mute', true]);
  }
});

test('a player that starts without sound says how to turn it on', async ({ page }) => {
  await openMusic(page, { muted: true });
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText('The sound is off. Uncheck Mute to turn it on.');
  await expect(mute(page)).toBeChecked();
  await mute(page).click();
  await expect.poll(() => received(page)).toEqual([['load', 0], ['play'], ['mute', false]]);
  await expect(status(page)).toHaveText(playing(0));
});

test('where the device sets the loudness itself there is no Volume, and Mute stays', async ({
  page,
}) => {
  await openMusic(page, { fixed: true });
  await expect(music(page).getByRole('slider', { name: 'Volume' })).toHaveCount(0);
  await expect(mute(page)).toBeVisible();
  await start(page);
  await mute(page).click();
  await expect(mute(page)).toBeChecked();
});
