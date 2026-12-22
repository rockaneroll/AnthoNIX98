import { expect, type Page } from '@playwright/test';
import { site } from '../support/config/site.config.ts';
import {
  standIn,
  type Facts,
  type Received,
  type StandIn,
  type StandInOptions,
} from '../support/player.ts';
import { frame, shortcut } from './helpers.ts';

export const { title } = site.music;
/** The songs of the example, each with the file it comes in. The last one is of another source. */
export const tracks = site.music.tracks.map((track) => ({
  title: track.title,
  artist: track.artist,
  file: 'file' in track ? track.file : `${track.song}.wav`,
}));

/** Opens the music window from its shortcut, with the browser's own player. */
export async function openWindow(page: Page) {
  await page.goto('./?wake');
  await expect(frame(page, 'about')).toBeVisible();
  await shortcut(page, 'music').focus();
  await page.keyboard.press('Enter');
  await expect(frame(page, 'music').locator('.music')).toBeVisible();
}

/** Opens the music window with the stand-in in place of the browser's player. */
export async function openMusic(page: Page, options: StandInOptions = {}) {
  await page.addInitScript(standIn, options);
  await openWindow(page);
}

export const music = (page: Page) => frame(page, 'music');

/** Gives the music window another size, as dragging its corner would. */
export const resize = (page: Page, width: number, height: number) =>
  page.evaluate(
    ([width, height]) => {
      const window = document.querySelector<HTMLElement>('[data-window="music"]');
      if (window) Object.assign(window.style, { width: `${width}px`, height: `${height}px` });
    },
    [width, height] as const,
  );

export const status = (page: Page) => music(page).getByRole('status');
export const key = (page: Page, name: string) =>
  music(page).getByRole('button', { name, exact: true });
export const slider = (page: Page, name: string) =>
  music(page).getByRole('slider', { name, exact: true });
/** The time in the readout. */
export const digits = (page: Page) => music(page).locator('.music__digits');
/** The song number in the readout, "[02]". */
export const number = (page: Page) => music(page).locator('.music__number');
export const display = (page: Page) => music(page).getByRole('group', { name: 'Display' });
/** The Track list, a select of the songs. */
export const track = (page: Page) => music(page).getByRole('combobox', { name: 'Track' });
export const field = (page: Page, name: 'Artist' | 'Title') =>
  music(page).getByRole('textbox', { name });
export const mute = (page: Page) => music(page).getByRole('checkbox', { name: 'Mute' });
/** The two panes of the status bar. */
export const panes = (page: Page) => music(page).locator('.music__pane');
export const playing = (index: number) =>
  `Playing: ${tracks[index]!.title}, ${tracks[index]!.artist}`;
const two = (index: number) => String(index + 1).padStart(2, '0');

/**
 * The readout and the fields show this song. With `reported`, the player says it plays it: its number is lit and Play
 * is greyed. Without, nothing is shown as playing.
 */
export async function shows(page: Page, index: number, reported: boolean) {
  await expect(number(page)).toHaveText(`[${two(index)}]`);
  await expect(track(page)).toHaveValue(String(index));
  await expect(field(page, 'Artist')).toHaveValue(tracks[index]!.artist);
  if (reported) {
    await expect(number(page)).not.toHaveAttribute('data-soft');
    await expect(key(page, 'Play')).toHaveAttribute('aria-disabled', 'true');
  } else await expect(key(page, 'Play')).toHaveAttribute('aria-disabled', 'false');
}

/** Opens a menu of the menu bar with the mouse and presses one of its items. */
export async function choose(page: Page, menu: string, item: string) {
  await music(page).getByRole('menubar').getByRole('menuitem', { name: menu, exact: true }).click();
  await music(page).getByRole('menu', { name: menu }).getByText(item, { exact: true }).click();
}

type Player = Window & { player: StandIn };

/** How many players have a song. */
export const players = (page: Page) =>
  page.evaluate(() => (window as unknown as Player).player.count);

type Hooks = Pick<StandIn, 'tick' | 'end' | 'fail' | 'quiet'>;
/** Has the player do something by itself: tick, end, fail or fall quiet. */
export const hook = <Name extends keyof Hooks>(
  page: Page,
  name: Name,
  ...args: Parameters<Hooks[Name]>
) =>
  page.evaluate(
    ([name, args]) =>
      (window as unknown as { player: Record<string, (...rest: unknown[]) => void> }).player[name]!(
        ...args,
      ),
    [name, args] as const,
  );
/** Has the player say one of its events once these are the facts, though it was told to be quiet. */
export const report = (page: Page, facts: Facts, event?: string) =>
  page.evaluate(([facts, event]) => (window as unknown as Player).player.report(facts, event), [
    facts,
    event,
  ] as const);

/** The song in the player, by its place on the tape. */
export const songIn = async (page: Page) => {
  const song = await page.evaluate(() => (window as unknown as Player).player.song);
  return tracks.findIndex(({ file }) => file === song);
};

/** Everything the player was asked, a song by its place on the tape. */
export async function received(page: Page): Promise<Received[]> {
  const all = await page.evaluate(() => (window as unknown as Player).player.received);
  return all.map(([name, ...values]) =>
    name === 'load'
      ? [name, tracks.findIndex(({ file }) => file === values[0])]
      : [name, ...values],
  );
}
export const funcs = async (page: Page) => (await received(page)).map(([name]) => name);
export const last = async (page: Page) => (await received(page)).at(-1);
/** The value of everything it was asked by this name, in order: ['load', 1] gives 1. */
export const sent = async (page: Page, asked: string) =>
  (await received(page)).filter(([name]) => name === asked).map(([, value]) => value);
/** What a test reads as received counts from here. */
export const forget = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as Player).player.received = [];
  });

/** Chooses a song in the Track list while stopped, presses Play, and waits until the player says it plays. */
export async function start(page: Page, index = 0) {
  await track(page).selectOption(String(index));
  await key(page, 'Play').click();
  await expect(status(page)).toHaveText(playing(index));
  await forget(page);
}

/** Every sentence the status line says from now on. */
export async function listen(page: Page) {
  await status(page).evaluate((line) => {
    const said: string[] = [];
    Object.assign(window, { said });
    new MutationObserver(() => {
      const words = line.textContent ?? '';
      if (said.at(-1) !== words) said.push(words);
    }).observe(line, { childList: true, characterData: true, subtree: true });
  });
  return () => page.evaluate(() => (window as unknown as { said: string[] }).said);
}
