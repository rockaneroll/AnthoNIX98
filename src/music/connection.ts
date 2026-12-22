import { el } from '../ui/element.ts';
import {
  aboutPlayer,
  commandText,
  embedUrl,
  isPlayerMessage,
  PLAYER_ORIGIN,
  readPlayerMessage,
  type CommandArg,
  type PlayerNews,
} from './player.ts';

const LISTEN_MS = 250;
const LISTEN_TIMES = 20;
/** Choices made in quick succession add up to one. */
export const SETTLE_MS = 300;
/** Between two songs the player says "paused" for a few milliseconds. One that lasts longer is a real pause. */
const PASSING_MS = 250;

/**
 * The player that makes the sound. It is there, silent, with the chosen song in it, before Play is pressed: Safari lets
 * a song start only when `playVideo` goes out in the press itself, to a player that was built with the song. One that
 * was given another song before it ever played stays silent there. Once it has played, it may start any other. Another
 * choice before Play, Stop and the end of the tape put a new one in its place, and closing the window takes it away. It
 * stays rendered and inside the screen, under the deck, which covers it: browsers may stop a frame that is hidden in any
 * other way. Only messages from its own address and its own frame are read.
 */
export function createEngine(
  ids: readonly string[],
  signal: AbortSignal,
  hear: (news: PlayerNews) => void,
) {
  const element = el('div', { class: 'music__engine', 'aria-hidden': 'true' });
  let player: HTMLIFrameElement | undefined;
  let listening: ReturnType<typeof setInterval> | undefined;
  let settling: ReturnType<typeof setTimeout> | undefined;
  let pausing: ReturnType<typeof setTimeout> | undefined;
  let heard = false;
  /** It was called as often as it is called, and never answered: it did not load, or it is not there. */
  let lost = false;
  /** The song it has, or was told to get. */
  let given: number | undefined;
  /** The song it last named. */
  let named: string | undefined;
  /** The song the round began with: the tape goes on by itself until it comes to this one again. */
  let first = 0;
  /** The tape came to this song by itself. If it cannot play, the tape goes on; a song somebody chose says why. */
  let rolling = false;
  /** To be played as soon as the player has it. */
  let waiting = false;
  /** It was told to play, and has not said a word since. */
  let owes = false;
  /** It has played. */
  let sounded = false;
  /** It said why the song it has cannot play. */
  let failed = false;
  /** The song it was told to leave: until it names another, its reports are still about this one. */
  let leaving: string | undefined;
  /** The volume and the sound it last reported. It says them and its song once, and the window asks anew at every Play. */
  let sound: Pick<PlayerNews, 'volume' | 'muted'> = {};
  let tell = false;
  /** On its way to another song. */
  let changing = false;

  const post = (frame: HTMLIFrameElement, text: string) =>
    frame.contentWindow?.postMessage(text, PLAYER_ORIGIN);
  const command = (func: string, args: readonly CommandArg[] = []) => {
    if (player) post(player, commandText(func, args));
  };
  // The player reports errors and changes only to a page that asks for them.
  const ask = () => {
    command('addEventListener', ['onStateChange']);
    command('addEventListener', ['onError']);
  };
  const quiet = () => {
    clearInterval(listening);
    listening = undefined;
  };
  const remove = () => {
    quiet();
    clearTimeout(settling);
    clearTimeout(pausing);
    player?.remove();
    player = undefined;
    heard = lost = waiting = owes = sounded = failed = changing = rolling = false;
    given = named = leaving = undefined;
    sound = {};
  };

  /** A new player with this song in it, silent. */
  const prepare = (index: number) => {
    remove();
    const video = ids[index];
    if (!video) return;
    const frame = el('iframe', {
      class: 'music__player',
      src: embedUrl(video, location.origin),
      title: 'Sound',
      tabindex: '-1',
      allow: 'autoplay; encrypted-media',
      // The player refuses a page that does not say which site it is on.
      referrerpolicy: 'strict-origin-when-cross-origin',
    });
    frame.addEventListener(
      'load',
      () => {
        if (frame !== player) return;
        // Said until the player answers, because it may not be listening yet when the page has loaded.
        const listen = () =>
          post(frame, JSON.stringify({ event: 'listening', id: 'music', channel: 'widget' }));
        let times = 1;
        listen();
        listening = setInterval(() => {
          if (++times <= LISTEN_TIMES) return listen();
          lost = true;
          quiet();
        }, LISTEN_MS);
        ask();
      },
      { once: true },
    );
    player = frame;
    given = index;
    element.replaceChildren(frame);
  };

  /** Has this song ready for Play, silent. */
  const cue = (index: number) => {
    clearTimeout(settling);
    if (given !== index) settling = setTimeout(() => prepare(index), SETTLE_MS);
  };
  const load = (index: number) => {
    clearTimeout(pausing);
    leaving = named === ids[index] ? undefined : named;
    given = index;
    failed = false;
    command('loadVideoById', [ids[index]!, 0]);
    changing = owes = true;
  };
  /** Plays the tape from this song. */
  const play = (index: number) => {
    first = index;
    rolling = false;
    tell = true;
    if (sounded && !owes) return load(index);
    // One that has not played is replaced when it has another song, when it does not answer, and when it said, before
    // anyone listened, that its song cannot play: a new one says it again.
    if (failed || lost || given !== index) prepare(index);
    owes = true;
    waiting = named !== ids[index];
    if (!waiting) command('playVideo');
  };
  /** Passes on what the visitor asks of the song in the player. */
  const send = (func: string, args: readonly CommandArg[]) => {
    if (func === 'playVideo') leaving = undefined;
    if (func === 'pauseVideo') changing = waiting = false;
    command(func, args);
  };

  const pass = (news: PlayerNews, video = news.video) => {
    const all = tell ? { ...news, ...sound, video } : news;
    tell = false;
    hear(all);
  };
  const report = (news: PlayerNews) => {
    if (news.volume !== undefined) sound = { ...sound, volume: news.volume };
    if (news.muted !== undefined) sound = { ...sound, muted: news.muted };
    if (news.video !== undefined || news.foreign) named = news.video;
    if (news.foreign || (news.video !== undefined && news.video !== leaving)) leaving = undefined;
    if (news.error !== undefined) failed = true;
    if (news.state === 1) sounded = true;
    if (news.state === 1 || news.error !== undefined) changing = false;
    if (waiting && given !== undefined && named === ids[given]) {
      waiting = false;
      owes = true;
      command('playVideo');
    }
    if (leaving) return pass(aboutPlayer(news));
    const over = (news.state === 0 && named !== undefined) || (news.error !== undefined && rolling);
    const next = named === undefined ? first : (ids.indexOf(named) + 1) % ids.length;
    if (news.state !== undefined || news.error !== undefined) clearTimeout(pausing);
    const passing = changing && news.state === 2;
    if (passing) pausing = setTimeout(() => hear({ state: 2 }), PASSING_MS);
    pass(passing ? { ...news, state: undefined } : news, named);
    if (!over) return;
    if (next !== first) {
      load(next);
      rolling = true;
      // At the end of the round the deck says what comes, and it ends with a song that cannot play all the same.
    } else if (news.error !== undefined) hear({ state: 0 });
  };

  addEventListener(
    'message',
    (event) => {
      if (!player || event.origin !== PLAYER_ORIGIN || event.source !== player.contentWindow)
        return;
      // Anything that is not JSON is not an answer: it neither stops the calls nor counts as one.
      if (!isPlayerMessage(event.data)) return;
      if (!heard) {
        heard = true;
        quiet();
        ask();
      }
      owes = false;
      report(readPlayerMessage(event.data, ids));
    },
    { signal },
  );
  signal.addEventListener('abort', remove);

  return { element, prepare, cue, play, send };
}
