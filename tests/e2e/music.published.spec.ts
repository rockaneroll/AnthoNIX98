import { expect, test } from '@playwright/test';
import { site } from '../../site.config.ts';
import { frame } from './helpers.ts';

test('every song of this site’s tape fits the music window as it opens', async ({ page }) => {
  await page.goto('./?wake');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('menuitem', { name: site.music.title, exact: true }).click();
  const window = frame(page, 'music');
  await expect(window.getByRole('combobox', { name: 'Track' }).locator('option')).toHaveText(
    site.music.tracks.map(({ title }) => title),
  );
  // Each song in turn in the fields, the longest titles too.
  for (const [index, { artist }] of site.music.tracks.entries()) {
    await expect(window.locator('.music__number')).toHaveText(
      `[${String(index + 1).padStart(2, '0')}]`,
    );
    await expect(window.getByRole('textbox', { name: 'Artist' })).toHaveValue(artist);
    for (const part of ['.frame__body', '.music', '.music__deck']) {
      const spare = await window
        .locator(part)
        .evaluate((node) => node.clientHeight - node.scrollHeight);
      expect(spare, `${artist}: ${part}`).toBeGreaterThanOrEqual(0);
    }
    if (index < site.music.tracks.length - 1)
      await window.getByRole('button', { name: 'Next Track', exact: true }).click();
  }
});

test('this site’s tape plays its own files, fetches none before Play, and asks no other site', async ({
  page,
}) => {
  const { tracks } = site.music;
  const at = tracks.findIndex((track) => 'file' in track);
  const asked: URL[] = [];
  page.on('request', (request) => asked.push(new URL(request.url())));
  await page.goto('./?wake');
  await page.getByRole('button', { name: 'Start', exact: true }).click();
  await page.getByRole('menuitem', { name: site.music.title, exact: true }).click();
  const window = frame(page, 'music');
  const files = () => asked.filter(({ pathname }) => pathname.includes('/music/'));
  await expect(window.getByRole('status')).toHaveText(
    tracks.length ? 'Ready' : 'No songs here yet.',
  );
  expect(files()).toEqual([]);
  // An empty tape, or one that only a source of its own plays, has nothing of this site to fetch.
  if (at < 0) return;
  await window.getByRole('combobox', { name: 'Track' }).selectOption(String(at));
  await window.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(window.getByRole('status')).toContainText(`Playing: ${tracks[at]!.title}`);
  await expect(window.locator('.music__digits')).toHaveText(/^00:0[1-9]$/);
  expect(files().length).toBeGreaterThan(0);
  // A source in music.config.ts may ask a place of its own.
  if (tracks.every((track) => 'file' in track))
    expect(new Set(asked.map(({ origin }) => origin))).toEqual(
      new Set([new URL(page.url()).origin]),
    );
});
