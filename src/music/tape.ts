import type { MusicSource } from './source.ts';

interface Named {
  readonly title: string;
  readonly artist: string;
  /** The credit or licence the song asks for, in a sentence. Info shows it. */
  readonly credit?: string;
}

/** A song that is a file of the site. */
interface FileTrack extends Named {
  /** The name of a file in public/music/, without the folder: "night.mp3". */
  readonly file: string;
}

/** A song that a source in music.config.ts plays. */
interface SourceTrack extends Named {
  /** The name of the source. */
  readonly source: string;
  /** What the source calls the song. */
  readonly song: string;
}

export type Track = FileTrack | SourceTrack;

export interface MusicConfig {
  /** The title of the window. */
  readonly title: string;
  readonly tracks: readonly Track[];
}

/** A song and the source that plays it. */
export interface Placed {
  readonly source: MusicSource;
  readonly song: string;
}

/** A name with an ending, no folder or address in front of it, and nothing that ends a name in an address. */
const FILE = /^[^./\\?#][^/\\?#]*\.[a-z0-9]+$/i;

/** What is wrong with a song on the tape, in the words of a person who wrote it there. */
function mistake(track: Track, sources: readonly MusicSource[]): string | undefined {
  const { title } = track;
  if ('youtube' in track)
    return `"${title}" has a youtube id. Songs are files now: put one you may publish into public/music/ and name it with file.`;
  if ('source' in track) {
    if ('file' in track) return `"${title}" has a file and a source. Keep one of them.`;
    if (!sources.some(({ name }) => name === track.source))
      return `"${title}" names the source "${track.source}", and music.config.ts has none of that name.`;
    return track.song
      ? undefined
      : `"${title}" does not say which song of "${track.source}" it is.`;
  }
  if (!track.file) return `"${title}" needs a file: the name of one in public/music/.`;
  return FILE.test(track.file)
    ? undefined
    : `"${track.file}" for "${title}" is not the name of a file. Put the song into public/music/ and write its name alone, without # or ?, such as night.mp3.`;
}

/** Stops the desktop with a plain message when the tape in site.config.ts cannot work. */
export function checkMusic(
  { title, tracks }: MusicConfig,
  sources: readonly MusicSource[] = [],
): void {
  if (!title.trim()) throw new Error('The music window needs a title.');
  const seen = new Set<string>();
  for (const track of tracks) {
    const wrong = mistake(track, sources);
    if (wrong) throw new Error(wrong);
    const song = 'file' in track ? track.file : `${track.source}: ${track.song}`;
    if (seen.has(song)) throw new Error(`"${track.title}" is on the tape twice.`);
    seen.add(song);
  }
}

/** Each song of the tape with the source that plays it. */
export const place = (
  tracks: readonly Track[],
  files: MusicSource,
  sources: readonly MusicSource[],
): readonly Placed[] =>
  tracks.map((track) =>
    'file' in track
      ? { source: files, song: track.file }
      : { source: sources.find(({ name }) => name === track.source) ?? files, song: track.song },
  );
