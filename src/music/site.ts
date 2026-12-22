import { sources } from '../../music.config.ts';
import { site } from '../../site.config.ts';
import { audioPlayer } from './audio.ts';
import type { MusicSource } from './source.ts';
import { checkMusic, place, type MusicConfig } from './tape.ts';

/** The tape as site.config.ts describes it. */
export const tape: MusicConfig = site.music;

/** The files in public/music/. */
const files: MusicSource = {
  name: 'this site',
  // Not encodeURIComponent: the server of `npm run dev` finds no file whose & or + is written as a number.
  open: audioPlayer((file) => `music/${encodeURI(file)}`),
};

/** The songs of the tape, each with what plays it. */
export const songs = place(tape.tracks, files, sources);

/** Stops the desktop with a plain message when the tape cannot work. */
export const checkTape = () => checkMusic(tape, sources);
