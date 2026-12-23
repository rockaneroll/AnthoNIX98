import { jpeg, png } from './notes-pictures.ts';
import { mp3, riff } from './notes-sounds.ts';

/**
 * Pictures and songs can carry notes that nobody sees: where a photo was taken, the camera, a name, an address in a
 * comment. This takes them out of JPEG, PNG, WebP, WAV and MP3 files. A file that is not built the way it expects is
 * left alone, because a guess could cost a part of the picture or the song.
 */
const KINDS: readonly (readonly [RegExp, (data: Buffer) => Buffer | undefined])[] = [
  [/^\xff\xd8\xff/, jpeg],
  [/^\x89PNG\r\n\x1a\n/, png],
  [/^RIFF[^]{4}(?:WEBP|WAVE)/, riff],
  [/^(?:ID3|APETAGEX|\xff[\xe2-\xff])/, mp3],
];

/** What can hold a place or a name without showing it. */
const MAY_HIDE =
  /\.(?:jpe?g|png|webp|gif|avif|hei[cf]|tiff?|bmp|wav|mp3|aac|m4a|ogg|opus|flac|mp4|mov|webm|pdf)$/i;

/** The file without its notes, or nothing when it cannot be looked through. */
export function withoutNotes(bytes: Uint8Array): Buffer | undefined {
  const data = Buffer.from(bytes);
  const head = data.toString('latin1', 0, 12);
  return KINDS.find(([kind]) => kind.test(head))?.[1](data);
}

export const carriesNotes = (data: Uint8Array) =>
  withoutNotes(data)?.equals(Buffer.from(data)) === false;

/** Notes may be in there, and nobody here can tell. */
export const isClosed = (path: string, data: Uint8Array) =>
  MAY_HIDE.test(path) && withoutNotes(data) === undefined;
