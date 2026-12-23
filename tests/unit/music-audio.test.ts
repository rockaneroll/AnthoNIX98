import { afterEach, expect, test, vi } from 'vitest';
import { audioPlayer } from '../../src/music/audio.ts';
import type { PlayerNews } from '../../src/music/source.ts';

/** The browser's player as far as ours looks at it. A test sets what it is doing and says which event came. */
class Fake extends EventTarget {
  static last: Fake;
  readonly HAVE_FUTURE_DATA = 3;
  paused = true;
  ended = false;
  readyState = 0;
  duration = NaN;
  currentTime = 0;
  volume = 1;
  muted = false;
  error: { code: number } | null = null;
  constructor() {
    super();
    Fake.last = this;
  }
  play() {
    this.paused = false;
    return Promise.resolve();
  }
  pause() {
    this.paused = true;
  }
  load() {}
  removeAttribute() {}
  now(state: Partial<Fake>, ...events: string[]) {
    Object.assign(this, state);
    for (const type of events) this.dispatchEvent(new Event(type));
  }
}

function open() {
  vi.stubGlobal('Audio', Fake);
  const heard: PlayerNews[] = [];
  const player = audioPlayer((song) => `music/${song}`)((news) => heard.push(news));
  player.load('one.mp3');
  player.play();
  return { player, heard, audio: Fake.last };
}
afterEach(() => vi.unstubAllGlobals());

const states = (heard: PlayerNews[]) => heard.splice(0).map(({ state }) => state);

test('a pause that came from a media key or a phone call is a pause from its first event on', () => {
  const { heard, audio } = open();
  audio.now({ readyState: 4 }, 'playing');
  // The browser tells the time before it tells the pause.
  audio.now({ paused: true }, 'timeupdate', 'pause');
  expect(states(heard)).toEqual(['playing', 'paused', 'paused']);
});

test('the end of a song is said once, and not as a pause first', () => {
  const { heard, audio } = open();
  audio.now({ readyState: 4 }, 'playing');
  audio.now({ paused: true, ended: true }, 'timeupdate', 'pause', 'ended');
  expect(states(heard)).toEqual(['playing', 'ended']);
});

test('a song that cannot play says why, and nothing after that hides it', () => {
  const { player, heard, audio } = open();
  audio.now({ error: { code: 4 } }, 'error', 'timeupdate', 'pause');
  player.pause();
  // It had said nothing before, so it says how loud it is too: Volume and Mute wait for that.
  expect(heard).toEqual([
    { error: 'missing, or a kind this browser cannot play', volume: 100, muted: false },
  ]);
});

test('a player that is closed says nothing more', () => {
  const { player, heard, audio } = open();
  audio.now({ readyState: 4 }, 'playing');
  player.close();
  audio.now({}, 'timeupdate', 'pause');
  expect(states(heard)).toEqual(['playing']);
});

test('the loudness is said once of each song and at every change, also when a song cannot play', () => {
  const { player, heard, audio } = open();
  const loudness = () => heard.splice(0).map(({ volume, muted }) => [volume, muted]);
  audio.now({ readyState: 4 }, 'playing', 'timeupdate');
  expect(loudness()).toEqual([
    [100, false],
    [undefined, undefined],
  ]);
  audio.now({ error: { code: 4 } }, 'error');
  audio.now({ muted: true, volume: 0.4 }, 'volumechange');
  expect(heard.splice(0)).toEqual([
    { error: 'missing, or a kind this browser cannot play' },
    { volume: 40, muted: true },
  ]);
  audio.error = null;
  player.load('two.mp3');
  audio.now({}, 'playing', 'timeupdate');
  expect(loudness()).toEqual([
    [40, true],
    [undefined, undefined],
  ]);
});
