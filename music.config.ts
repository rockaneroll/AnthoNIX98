import type { MusicSource } from './src/public.ts';

/**
 * Where the music window may find songs beyond the files in public/music/. Empty, as here, means every song is a file
 * of this site: no server, no key and nothing to pay. A source runs in the visitor's browser, so never give it a key.
 * See "The music layer" in README.md.
 */
export const sources: readonly MusicSource[] = [];
