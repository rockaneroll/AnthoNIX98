/**
 * The music layer: what is on the tape, what plays it, and the rules of the deck. The rest of the site uses it only
 * through this file, and it knows nothing of the window. Songs come from the files in public/music/, or from the
 * sources that music.config.ts names.
 */
export { audioPlayer } from './audio.ts';
export {
  shown,
  startDeck,
  step,
  type Deck,
  type Input,
  type Output,
  type TimeMode,
} from './deck.ts';
export { createEngine } from './engine.ts';
export { checkTape, songs, tape } from './site.ts';
export type { MusicSource, Player, PlayerNews, PlayerState } from './source.ts';
export type { MusicConfig, Track } from './tape.ts';
export { discLeft, lengthOf, position, spokenTime, timeText, totalLength } from './time.ts';
export { sentence } from './words.ts';
