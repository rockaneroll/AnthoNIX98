/**
 * Stands in for the browser's own player in the tests of the music window, so that a test decides what the player
 * says and when. It behaves as `<audio preload="none">` does in Chromium: silent until it is told to play, its events
 * after the call that caused them, a pause that nobody asked for at the end of a song. The songs themselves are tried
 * with the real one in music-files.spec.ts.
 */
export interface StandInOptions {
  /** Does not start a song the first time it is told to, as a browser that wants another press. */
  readonly hold?: boolean;
  /** Songs that cannot be played, by file. */
  readonly refuses?: readonly string[];
  /** Never answers at all. */
  readonly silent?: boolean;
  /** Starts with the sound off. */
  readonly muted?: boolean;
  /** Seconds in each song, by file; 0 is one that never says. Any other song is 200 seconds long. */
  readonly durations?: Readonly<Record<string, number>>;
  /** Ends up this much below the volume it was asked for. */
  readonly lower?: number;
  /** Reports a seek or a volume this many milliseconds late, as a slow player would. */
  readonly slow?: number;
  /** Sets its loudness itself, as a phone does, and ignores a page that tries. */
  readonly fixed?: boolean;
}

/** One thing the player was asked, such as ['seek', 93]. A song is there by the last part of its address. */
export type Received = readonly [name: string, ...values: (string | number | boolean)[]];

/** What a test may set before the player says one of its events. */
export interface Facts {
  time?: number;
  length?: number;
  /** As `readyState`: 4 when it can play on, 0 when it has nothing yet. */
  ready?: number;
  paused?: boolean;
  muted?: boolean;
  volume?: number;
}

/** What a test reads and does through `window.player`. */
export interface StandIn {
  received: Received[];
  /** The song it has, or nothing once it is closed. */
  song: string;
  /** Players with a song: one, until the window closes. */
  count: number;
  tick(time: number, length?: number): void;
  end(): void;
  fail(code?: number): void;
  quiet(on?: boolean): void;
  report(facts: Facts, event?: string): void;
}

/** Runs in the page before anything else does, so it uses nothing from outside itself. */
export function standIn(options: StandInOptions): void {
  const { hold = false, refuses = [], silent = false, durations = {} } = options;
  const { lower = 0, slow = 0, fixed = false } = options;
  const player: StandIn = {
    ...{ received: [], song: '', count: 0 },
    ...{ tick() {}, end() {}, fail() {}, quiet() {}, report() {} },
  };

  function StandInAudio() {
    const audio = new EventTarget();
    /** It opens at 80, which nothing in the window could know but from the player. */
    const now = {
      time: 0,
      length: NaN,
      ready: 0,
      paused: true,
      muted: !!options.muted,
      volume: 80,
    };
    let error: { code: number } | null = null;
    let ended = false;
    let quiet = silent;
    let held = false;
    /** Counts the songs: what an earlier one still had to say is not said. */
    let turn = 0;
    const tell = (...types: string[]) =>
      types.forEach((type) => audio.dispatchEvent(new Event(type)));
    const say = (...types: string[]) => void setTimeout(() => quiet || tell(...types));
    const later = (change: () => void) => void (slow ? setTimeout(change, slow) : change());
    const refusal = (name: string) => Promise.reject(new DOMException('', name));

    const load = (file: string) => {
      if (!turn) player.count += 1;
      turn += 1;
      player.song = file;
      player.received.push(['load', file]);
      if (now.time) say('timeupdate');
      Object.assign(now, { time: 0, length: NaN, ready: 0, paused: true });
      [error, ended, held] = [null, false, false];
    };
    const arrive = () => {
      if (refuses.includes(player.song)) {
        error = { code: 4 };
        return say('error');
      }
      Object.assign(now, { ready: 4, length: durations[player.song] ?? 200 });
      say('durationchange', ...(now.paused ? [] : ['playing']));
    };
    const play = () => {
      player.received.push(['play']);
      if (quiet) return new Promise(() => {});
      if (hold && !held) {
        held = true;
        return refusal('NotAllowedError');
      }
      if (error) return refusal('NotSupportedError');
      if (ended) [ended, now.time] = [false, 0];
      if (!now.paused) return Promise.resolve();
      now.paused = false;
      say('play', now.ready < 3 ? 'waiting' : 'playing');
      if (now.ready < 3) {
        const mine = turn;
        setTimeout(() => mine === turn && arrive());
      }
      return Promise.resolve();
    };
    const pause = () => {
      player.received.push(['pause']);
      if (quiet || now.paused) return;
      now.paused = true;
      say('timeupdate', 'pause');
    };

    Object.defineProperties(audio, {
      ...Object.getOwnPropertyDescriptors({
        ...{ preload: 'auto', HAVE_FUTURE_DATA: 3, play, pause, load() {} },
        removeAttribute() {
          player.count -= 1;
          player.song = '';
        },
      }),
      src: { set: (address: string) => load(decodeURIComponent(address.split('/').pop() ?? '')) },
      error: { get: () => error },
      ended: { get: () => ended },
      paused: { get: () => now.paused },
      readyState: { get: () => now.ready },
      duration: { get: () => now.length || NaN },
      currentTime: {
        get: () => now.time,
        set(seconds: number) {
          player.received.push(['seek', seconds]);
          if (quiet) return;
          const mine = turn;
          later(() => {
            if (mine !== turn) return;
            now.time = seconds;
            say('timeupdate');
          });
        },
      },
      volume: {
        get: () => now.volume / 100,
        set(part: number) {
          const percent = Math.round(part * 100);
          if (fixed) return;
          // The window tries this on a player with no song, which answers at once.
          // The window tries this on a player that never gets a song.
          if (!turn) return void (now.volume = percent);
          player.received.push(['volume', percent]);
          if (quiet) return;
          later(() => {
            now.volume = percent - lower;
            say('volumechange');
          });
        },
      },
      muted: {
        get: () => now.muted,
        set(on: boolean) {
          if (!turn) return void (now.muted = on);
          player.received.push(['mute', on]);
          if (quiet) return;
          now.muted = on;
          say('volumechange');
        },
      },
    });

    const report = (facts: Facts, event = 'timeupdate') => {
      Object.assign(now, facts);
      tell(event);
    };
    Object.assign(player, {
      report,
      tick: (time: number, length = now.length) => report({ time, length }),
      end() {
        ended = true;
        now.paused = true;
        tell('timeupdate', 'pause', 'ended');
      },
      fail(code = 3) {
        error = { code };
        tell('error');
      },
      quiet: (on = true) => void (quiet = on),
    });
    return audio;
  }

  Object.assign(window, { Audio: StandInAudio, player });
}
