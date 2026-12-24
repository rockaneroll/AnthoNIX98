import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { site } from '../../site.config.ts';
import { windows } from '../../windows.config.ts';
import { frame, shortcut } from './helpers.ts';

for (const size of [
  { width: 1280, height: 800 },
  { width: 390, height: 844 },
]) {
  test(`every window of this site opens without a problem at ${size.width} pixels`, async ({
    page,
  }) => {
    const problems: string[] = [];
    page.on('pageerror', (error) => problems.push(error.message));
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    page.on('response', (response) => {
      if (response.status() >= 400) problems.push(`${response.status()} ${response.url()}`);
    });
    await page.setViewportSize(size);
    await page.goto('./?wake', { waitUntil: 'networkidle' });
    await page.locator('.area, .broken').waitFor();
    expect(await page.locator('.broken').allInnerTexts()).toEqual([]);
    await expect(page).toHaveTitle(site.title);
    if (site.wallpaper.kind === 'tile')
      await expect(page.locator('.wallpaper pattern path')).not.toHaveCount(0);
    for (const { id, title } of windows) {
      if (!(await frame(page, id).isVisible())) {
        await page.getByRole('button', { name: 'Start', exact: true }).click();
        await page.getByRole('menuitem', { name: title, exact: true }).click();
      }
      const body = frame(page, id).locator('.frame__body');
      await expect(body.locator(':scope > *'), id).not.toHaveCount(0);
      await expect(body).not.toContainText('This window could not load');
      await expect(shortcut(page, id)).toHaveCount(1);
    }
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(sideways).toBe(0);
    expect(problems).toEqual([]);
  });
}

test('an AI agent can read the facts of this site in llms.txt', async ({ request }) => {
  const response = await request.get('./llms.txt');
  expect(response.status()).toBe(200);
  const text = await response.text();
  expect(text.startsWith(`# ${site.name}\n`)).toBe(true);
  for (const { title } of site.assistant.facts) expect(text).toContain(`### ${title}`);
});

test('it is as small to start, and as well tested, as its README says', async ({ page }) => {
  // A README that gives no such numbers, as in a copy, has nothing to keep.
  const readme = readFileSync('README.md', 'utf8').replace(/\s+/g, ' ');
  const count = JSON.parse(readFileSync('tests/count.json', 'utf8')) as Record<string, number>;
  const [, unit = 0, browser = 0] =
    /more than (\d+) unit tests and (\d+) browser tests/.exec(readme) ?? [];
  expect(count.unit).toBeGreaterThan(Number(unit));
  expect(count.e2e).toBeGreaterThan(Number(browser));

  const [, most] = /less than (\d+) KB of code and styles, compressed/.exec(readme) ?? [];
  const sizes: Promise<number>[] = [];
  page.on('response', (response) => {
    if (/\.(?:js|css)$/.test(new URL(response.url()).pathname))
      sizes.push(response.body().then((body) => gzipSync(body).length));
  });
  await page.goto('./?wake', { waitUntil: 'networkidle' });
  const size = (await Promise.all(sizes)).reduce((sum, each) => sum + each, 0);
  expect(size).toBeGreaterThan(1000);
  if (most) expect(size).toBeLessThan(Number(most) * 1000);
});
