import { audioPlayer, type MusicSource } from '../../../src/public.ts';

/** A source as a copy might write one: songs that have an address, played by the browser. */
const shelf: MusicSource = {
  name: 'the shelf',
  open: audioPlayer((song) => `music/shelf/${song}.wav`),
};

export const sources: readonly MusicSource[] = [shelf];
