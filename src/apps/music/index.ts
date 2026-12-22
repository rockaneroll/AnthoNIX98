import {
  createEngine,
  sentence,
  songs,
  startDeck,
  step,
  tape,
  type Deck,
  type Input,
  type Output,
  type TimeMode,
} from '../../music/index.ts';
import type { WindowModule } from '../../shell/app.ts';
import { el } from '../../ui/element.ts';
import type { MenuEntry } from '../../ui/menu.ts';
import { setAttribute, setText } from '../../ui/update.ts';
import { createDisplay, MODE_NAMES } from './display.ts';
import { createFields } from './fields.ts';
import { createMenuBar, type Heading } from './menus.ts';
import { createPanes } from './panes.ts';
import { createKeys, createLoudness } from './transport.ts';

const TICK_MS = 250;
/** Quick choices of a song settle for this long, and only the last one is loaded. */
const SETTLE_MS = 300;

/** Where the songs come from, and the credit each of them asks for: the window says it once the visitor asks. */
function credits(): readonly string[] {
  if (!songs.length) return ['There is nothing on this tape yet.'];
  const from = [...new Set(songs.map(({ source }) => source.name))].join(' and ');
  return [
    `The songs belong to their owners. They come from ${from}, and nothing plays until you press Play.`,
    ...tape.tracks.flatMap(({ title, credit }) => (credit ? [`${title}: ${credit}`] : [])),
  ];
}

/** Gives the song its name on the lock screen of a phone, and on the media keys of a computer. */
function announce(index: number): void {
  if (!('mediaSession' in navigator)) return;
  const track = tape.tracks[index];
  navigator.mediaSession.metadata = track
    ? new MediaMetadata({ title: track.title, artist: track.artist, album: tape.title })
    : null;
}

/** Some devices set the loudness themselves and ignore a page that tries. Nothing is loaded to find out. */
function fixedLoudness(): boolean {
  const probe = new Audio();
  probe.volume = 0.5;
  return probe.volume !== 0.5;
}

interface Actions {
  readonly exit: () => void;
  readonly volume: () => void;
  readonly about: () => void;
}

/** The menus of the window, made as each one opens so that their marks show the deck as it is. */
function headings(deck: () => Deck, run: (input: Input) => void, actions: Actions): Heading[] {
  const modes = () =>
    (Object.keys(MODE_NAMES) as TimeMode[]).map((mode): MenuEntry => ({
      label: MODE_NAMES[mode],
      choice: 'radio',
      checked: deck().mode === mode,
      run: () => run({ kind: 'mode', to: mode }),
    }));
  return [
    { label: 'Disc', entries: () => [{ label: 'Exit', run: actions.exit }] },
    {
      label: 'View',
      entries: () => [...modes(), { label: 'Volume Control', divided: true, run: actions.volume }],
    },
    {
      label: 'Options',
      entries: () => [
        {
          label: 'Continuous Play',
          choice: 'check',
          checked: deck().repeat,
          run: () => run({ kind: 'repeat' }),
        },
      ],
    },
    { label: 'Help', entries: () => [{ label: `About ${tape.title}`, run: actions.about }] },
  ];
}

/**
 * The CD player of 1998 for the songs in site.config.ts. It is silent until the visitor presses Play, and shows only
 * what the player of the song reports. Nothing here moves with the sound.
 */
export const mount: WindowModule['mount'] = (body, { signal, close }) => {
  const { tracks, title } = tape;
  let deck = startDeck(tracks.length);
  let ticking: ReturnType<typeof setInterval> | undefined;
  let settling: ReturnType<typeof setTimeout> | undefined;

  const run = (input: Input) => {
    const result = step(deck, input, performance.now());
    const before = deck;
    deck = result.deck;
    result.out.forEach(carry);
    if (!before.loaded && deck.cue !== before.cue) engine.prepare(deck.cue);
    if (deck.playing !== before.playing) announce(deck.playing);
    paint();
  };
  const engine = createEngine(songs, signal, (news) => run({ kind: 'news', news }));
  const display = createDisplay(run);
  const keys = createKeys(run);
  const fields = createFields(tracks, title, run);
  const loudness = createLoudness({
    dispatch: run,
    read: () => ({ deck, now: performance.now() }),
    fixedLoudness: fixedLoudness(),
    signal,
  });
  fields.element.append(loudness.element);
  const panes = createPanes();
  const said = el('span', { class: 'music__said' });
  const status = el('p', { class: 'music__status', role: 'status' }, said);
  const about = el(
    'div',
    { id: 'music-info', class: 'well prose music__about', hidden: true },
    ...credits().map((text) => el('p', {}, text)),
  );
  const info = el(
    'button',
    {
      type: 'button',
      class: 'button music__info',
      'aria-expanded': 'false',
      'aria-controls': 'music-info',
    },
    'Info',
  );
  const showAbout = (shown: boolean) => {
    about.hidden = !shown;
    info.setAttribute('aria-expanded', String(shown));
    if (shown) about.scrollIntoView({ block: 'nearest' });
  };
  info.addEventListener('click', () => showAbout(about.hidden !== false));
  const menus = createMenuBar(
    headings(() => deck, run, {
      exit: close,
      volume: loudness.focus,
      about: () => {
        showAbout(true);
        info.focus();
      },
    }),
    signal,
  );

  function carry(output: Output) {
    if (output.kind === 'load') {
      engine.play(output.index);
      ticking ??= setInterval(() => run({ kind: 'tick' }), TICK_MS);
    } else if (output.kind === 'remove') {
      engine.prepare(deck.cue);
      clearInterval(ticking);
      ticking = undefined;
    } else if (output.kind === 'settle') {
      clearTimeout(settling);
      settling = setTimeout(() => run({ kind: 'settle' }), SETTLE_MS);
    } else engine.send(output.command);
  }

  function paint() {
    const now = performance.now();
    display.paint(deck, now);
    keys.paint(deck, now);
    fields.paint(deck);
    loudness.paint(deck, now);
    panes.paint(deck);
    const words = sentence(deck.said, tracks);
    setText(said, words);
    // What two lines cannot hold ends in an ellipsis, and is whole under the pointer.
    setAttribute(said, 'title', words);
  }

  signal.addEventListener('abort', () => {
    clearInterval(ticking);
    clearTimeout(settling);
    announce(-1);
  });

  body.classList.add('frame__body--flush', 'frame__body--status');
  body.append(
    el(
      'div',
      { class: 'music' },
      menus.element,
      el(
        'div',
        { class: 'music__deck' },
        el('div', { class: 'music__top' }, display.element, keys.element),
        fields.element,
        el('div', { class: 'music__bar' }, status, info),
        about,
      ),
      panes.element,
    ),
  );
  engine.prepare(deck.cue);
  paint();
  if (body.parentElement?.contains(document.activeElement)) keys.play.focus();
};
