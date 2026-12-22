import type { Player, PlayerNews } from './source.ts';
import type { Command, DeckNews } from './deck.ts';
import type { Placed } from './tape.ts';

/**
 * Plays the tape with the players of its sources, one at a time, and tells the window what they say with the place of
 * the song on the tape. The tape goes on by itself until it comes to the song the round began with. What happens then
 * is the deck's to say.
 */
export function createEngine(
  songs: readonly Placed[],
  signal: AbortSignal,
  hear: (news: DeckNews) => void,
) {
  let player: Player | undefined;
  /** Counts the songs handed over. A report is about the last one, or it is too late and nobody hears it. */
  let turn = 0;
  /** Counts the players. One that is closed may still speak, and is not heard. */
  let opened = 0;
  /** The song the player has. */
  let given = -1;
  /** The song the round began with. */
  let first = 0;
  /** The tape came to this song by itself. If it cannot play, the tape goes on; a song somebody chose says why. */
  let rolling = false;
  /** It was told to play this song, so a new round with it begins with loading it again. */
  let used = false;
  /** This song cannot play. Another try loads it again. */
  let failed = false;
  /** The volume and the sound it last reported. A player may say them once, and the window asks anew at every Play. */
  let sound: Pick<PlayerNews, 'volume' | 'muted'> = {};
  let tell = false;

  const close = () => {
    turn++;
    opened++;
    player?.close();
    player = undefined;
  };
  /** Heard after the call it came from is over, so that a player may answer at once. */
  const listen = (player: number) => (news: PlayerNews) => {
    const mine = turn;
    if (player === opened) queueMicrotask(() => mine === turn && report(news));
  };
  const load = (index: number) => {
    const { source, song } = songs[index]!;
    const same = source === songs[given]?.source;
    given = index;
    used = false;
    failed = false;
    if (!same) close();
    turn++;
    if (!player) {
      player = source.open(listen(opened));
      if (sound.volume !== undefined) player.volume(sound.volume);
      if (sound.muted !== undefined) player.mute(sound.muted);
    }
    player.load(song);
  };
  const start = () => {
    used = true;
    player?.play();
  };

  /** Has this song ready for Play, silent. */
  const prepare = (index: number) => {
    rolling = false;
    if (songs[index]) load(index);
  };
  /** Plays the tape from this song. */
  const play = (index: number) => {
    first = index;
    rolling = false;
    tell = true;
    if (given !== index || used || failed) load(index);
    start();
  };
  /** Passes on what the visitor asks of the song in the player. */
  const send = (command: Command) => {
    if (command[0] === 'play') {
      if (failed) load(given);
      start();
    } else if (command[0] === 'pause') player?.pause();
    else if (command[0] === 'seek') player?.seek(command[1]);
    else if (command[0] === 'volume') player?.volume(command[1]);
    else player?.mute(command[1]);
  };

  function report(news: PlayerNews) {
    const song = given;
    const refused = news.error !== undefined;
    failed = refused || (failed && news.state !== 'playing');
    sound = { volume: news.volume ?? sound.volume, muted: news.muted ?? sound.muted };
    const all = { ...(tell && sound), ...news, song };
    tell = false;
    hear(all);
    if (news.state !== 'ended' && !(refused && rolling)) return;
    const next = (song + 1) % songs.length;
    if (next !== first) {
      rolling = true;
      load(next);
      start();
      // The round ends with a song that cannot play all the same.
    } else if (refused) hear({ state: 'ended', song });
  }

  signal.addEventListener('abort', close);
  return { prepare, play, send };
}
