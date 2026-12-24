/**
 * Takes the pictures for the README and for shared links from the built site, and lists them in assets.json. Old
 * entries stay, because earlier pictures are still in the history. Run it with: npm run pictures
 * Publishing needs only the picture for shared links, and asks for it alone: npm run pictures -- --shared
 */
import { mkdirSync } from 'node:fs';
import { chromium, type Page } from '@playwright/test';
import { preview } from 'vite';
import { site } from '../site.config.ts';
import { builtIn } from '../src/public.ts';
import { windows } from '../windows.config.ts';
import { listAsset } from './lib/assets.ts';
import { PICTURE } from './lib/page-tags.ts';
import { ownShots } from './lib/shots.ts';

const server = await preview({ preview: { port: 4390, host: '127.0.0.1' }, logLevel: 'error' });
const browser = await chromium.launch();

/** Opens a window at a place, and says whether this site has it. */
async function open(page: Page, id: string, x: number, y: number): Promise<boolean> {
  if (!windows.some((window) => window.id === id)) return false;
  await page.locator(`[data-shortcut="${id}"]`).dblclick();
  const bar = page.locator(`[data-window="${id}"] .frame__title`);
  const at = await bar.boundingBox();
  if (!at) throw new Error(`${id} did not open`);
  await page.mouse.move(at.x + 40, at.y + 8);
  await page.mouse.down();
  await page.mouse.move(x + 40, y + 8, { steps: 4 });
  await page.mouse.up();
  return true;
}

/** Asks the suggestion at this place, or the first. A site without any keeps an empty conversation. */
async function ask(page: Page, place: number) {
  const { suggestions } = site.assistant;
  const question = suggestions[place] ?? suggestions[0];
  if (!question) return;
  await page.getByRole('button', { name: question, exact: true }).click();
  await page.locator('.chat__answer').waitFor();
}

/** A new visitor. What is shown small in the README is twice as sharp, so that it can still be read. */
async function visit(width: number, height: number, address: string, scale = 2, phone = false) {
  const context = await browser.newContext({
    viewport: { width, height },
    reducedMotion: 'reduce',
    deviceScaleFactor: scale,
    ...(phone && { hasTouch: true, isMobile: true }),
  });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:4390/${address}`);
  return page;
}

/** The desktop with nothing open. */
async function desktop(...[width, height, scale, phone]: [number, number, number?, boolean?]) {
  const page = await visit(width, height, '?wake', scale, phone);
  const mistake = page.locator('.broken');
  await page.locator('[data-shortcut]').first().or(mistake).waitFor();
  if (await mistake.count()) throw new Error(`The site cannot start. ${await mistake.innerText()}`);
  // Whatever opens by itself is in the way.
  const close = page.locator('.frame').getByRole('button', { name: 'Close', exact: true });
  while (await close.count()) await close.last().click();
  return page;
}

async function save(page: Page, path: string) {
  const picture = await page.screenshot({ path });
  listAsset(
    path,
    'Screenshot of this project, by scripts/pictures.ts',
    'MIT, apart from the name and any artwork of your own in it',
  );
  console.log(`${path}  ${Math.round(picture.length / 1024)} KB`);
}

try {
  mkdirSync('docs/screenshots', { recursive: true });
  mkdirSync('public', { recursive: true });

  // The picture for shared links is also the README's first picture.
  const card = await desktop(PICTURE.width, PICTURE.height, 1);
  // The music window shows its readout, its keys and its fields above the note.
  await open(card, 'music', 300, 12);
  if (await open(card, 'assistant', 770, 90)) await ask(card, 0);
  // A window made for the picture alone, in letters that can be read on a small card.
  await card.evaluate(({ name, description }) => {
    const note = document.createElement('section');
    note.className = 'frame';
    note.toggleAttribute('data-active', true);
    Object.assign(note.style, { left: '110px', top: '268px', width: '570px', zIndex: '99' });
    const bar = document.createElement('header');
    bar.className = 'frame__bar';
    const title = document.createElement('h2');
    title.className = 'frame__title';
    title.textContent = 'README.TXT';
    bar.append(title);
    const body = document.createElement('div');
    body.className = 'frame__body';
    const big = document.createElement('div');
    big.textContent = name;
    big.style.cssText = 'font-size: 72px; font-weight: bold; line-height: 1.1; margin-bottom: 14px';
    const small = document.createElement('div');
    small.textContent = description;
    small.style.cssText = 'font-size: 26px; line-height: 1.35';
    body.append(big, small);
    note.append(bar, body);
    document.querySelector('.area')?.append(note);
  }, site);
  await card.mouse.move(1270, 560);
  await save(card, `public/${PICTURE.file}`);

  // The rest of the README's pictures: each window on its own, on a small desktop and on a phone.
  const all = !process.argv.includes('--shared');
  if (all && site.startUp) {
    const start = await visit(800, 500, '');
    await start.getByRole('button', { name: 'Wake' }).waitFor();
    await save(start, 'docs/screenshots/startup.png');
  }
  const shots: Record<string, { file: string; act?: (page: Page) => Promise<unknown> }> = {
    assistant: { file: 'ask', act: (page) => ask(page, 1) },
    music: { file: 'music', act: (page) => page.locator('.music__readout').waitFor() },
    terminal: {
      file: 'terminal',
      act: async (page) => {
        await page.getByRole('textbox', { name: 'Command' }).fill('tree');
        await page.keyboard.press('Enter');
      },
    },
    calculator: {
      file: 'calculator',
      act: async (page) => {
        for (const key of ['1', '9', 'Point', '9', '8', 'Multiply', '5', '0', 'Equals'])
          await page.getByRole('button', { name: key, exact: true }).click();
      },
    },
    pinball: {
      file: 'pinball',
      act: async (page) => {
        const table = page.locator('.pinball__table');
        await table.press('Enter');
        await table.press('Space', { delay: 900 });
        // Until the ball has rolled through the lanes and is among the buoys.
        await page.waitForFunction(() =>
          /[1-9]/.test(document.querySelector('.pinball__score')?.textContent ?? ''),
        );
        await table.press('p');
        await page.locator('.pinball__note').evaluate((note) => note.remove());
      },
    },
  };
  // The windows that a copy adds are what its README wants to show most.
  for (const { id, file } of ownShots(windows, Object.values(builtIn))) shots[id] = { file };
  for (const [id, { file, act }] of all ? Object.entries(shots) : []) {
    const page = await desktop(800, 500);
    if (!(await open(page, id, 230, 30))) continue;
    await act?.(page);
    await save(page, `docs/screenshots/${file}.png`);
  }
  const phones = {
    music: 'phone',
    assistant: 'phone-ask',
    calculator: 'phone-calculator',
    pinball: 'phone-pinball',
  };
  for (const [id, file] of all ? Object.entries(phones) : []) {
    if (!windows.some((window) => window.id === id)) continue;
    const page = await desktop(390, 844, 2, true);
    await page.locator(`[data-shortcut="${id}"]`).tap();
    await page.locator(`[data-window="${id}"]`).waitFor();
    await shots[id]?.act?.(page);
    await save(page, `docs/screenshots/${file}.png`);
  }
} finally {
  await browser.close();
  await server.close();
}
