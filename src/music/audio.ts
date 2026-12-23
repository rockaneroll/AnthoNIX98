import type { MusicSource, PlayerState } from './source.ts';

/** Why a song cannot play, by the browser's own error codes. It says the same of a missing file and a wrong one. */
const WHY: Readonly<Record<number, string>> = {
  2: 'the connection broke',
  3: 'the file is damaged',
  4: 'missing, or a kind this browser cannot play',
};

const CHANGES = [
  ...['play', 'waiting', 'playing', 'pause', 'ended', 'timeupdate'],
  'durationchange',
];

/** Closer to the end than this, a song that is paused would be over. */
const END_SECONDS = 0.25;

/**
 * Plays every song that has an address with the browser's own player: no server, no key, and nothing fetched before
 * Play. It is one player for the whole tape, because a phone lets only one that was started by a press start the next
 * song by itself.
 */
export const audioPlayer =
  (address: (song: string) => string): MusicSource['open'] =>
  (hear) => {
    const audio = new Audio();
    audio.preload = 'none';
    const life = new AbortController();
    /** It was heard, or asked to pause: from then on silence is a pause, and not a song that has not started. */
    let begun = false;
    /** The loudness is said once of each song, and when it changes, so that each word of it answers a request. */
    let said = false;

    const state = (): PlayerState => {
      if (audio.ended) return 'ended';
      if (audio.paused) return begun ? 'paused' : 'ready';
      if (audio.readyState < audio.HAVE_FUTURE_DATA) return 'loading';
      begun = true;
      return 'playing';
    };
    const loudness = () => {
      said = true;
      return { volume: Math.round(audio.volume * 100), muted: audio.muted };
    };
    const report = (event?: Event) => {
      // At the end of a song the browser first tells the time and a pause that nobody asked for.
      if (audio.error || (audio.ended && event?.type !== 'ended')) return;
      // Somebody pressed a media key, or the phone rang.
      if (event?.type === 'pause') begun = true;
      const { duration } = audio;
      hear({
        state: state(),
        time: audio.currentTime,
        ...(duration > 0 && Number.isFinite(duration) && { length: duration }),
        ...(!said && loudness()),
      });
    };
    for (const type of CHANGES) audio.addEventListener(type, report, { signal: life.signal });
    // Also of a song that is over or cannot play: the next one is as loud.
    audio.addEventListener('volumechange', () => hear(loudness()), { signal: life.signal });
    const fail = () =>
      audio.error && hear({ error: WHY[audio.error.code] ?? '', ...(!said && loudness()) });
    audio.addEventListener('error', fail, { signal: life.signal });

    return {
      load(song) {
        begun = said = false;
        audio.src = address(song);
      },
      // A browser that lets nothing start tells nobody else. A song that cannot play has an event of its own.
      play: () => void audio.play().catch(() => report()),
      pause() {
        begun = true;
        // A song that has not started has nothing to stop, and the browser says nothing of it.
        if (audio.paused) report();
        else audio.pause();
      },
      seek(seconds) {
        const last = Number.isFinite(audio.duration) ? audio.duration - END_SECONDS : seconds;
        // Before the beginning is the beginning, says the browser.
        audio.currentTime = Math.min(seconds, last);
      },
      volume: (percent) => void (audio.volume = percent / 100),
      mute: (on) => void (audio.muted = on),
      close() {
        life.abort();
        audio.pause();
        // Ends the download too.
        audio.removeAttribute('src');
        audio.load();
      },
    };
  };
