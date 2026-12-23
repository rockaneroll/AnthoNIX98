import { expect, test } from 'vitest';
import { carriesNotes, isClosed, withoutNotes } from '../../scripts/lib/notes.ts';
import {
  END,
  JFIF,
  PLACE,
  SEEN,
  START,
  bytes,
  chunk,
  exif,
  jpeg,
  part,
  png,
  riff,
  segment,
  upright,
} from '../support/media.ts';

const FILL = [0xff, 0xff];
const ADOBE = 'Adobe\0\x64\0\0\0\0\x01';
const MOVES = [chunk('acTL', 'two'), chunk('fcTL', 'one'), chunk('fdAT', 'seen')];

test.each([
  ['a photo with a place', jpeg(exif(1)), jpeg()],
  [
    'a photo with a comment and XMP',
    jpeg(segment(0xfe, PLACE), segment(0xe1, 'http://ns.adobe.com/xap/1.0/\0', PLACE)),
    jpeg(),
  ],
  [
    'a photo with the notes of an agency',
    jpeg(segment(0xed, 'Adobe_Photoshop2.5:', PLACE)),
    jpeg(),
  ],
  ['a photo with a film behind it', bytes(jpeg(), PLACE), jpeg()],
  ['a photo with something between its parts', jpeg(bytes('\0\0', PLACE)), jpeg()],
  [
    'a photo with a small one inside',
    bytes(START, segment(0xe0, 'JFIF\0\x01\x01\0\0\x01\0\x01\x02\x01', PLACE), SEEN, END),
    bytes(START, JFIF, SEEN, END),
  ],
  [
    'a photo that says how its colours are stored',
    jpeg(segment(0xee, ADOBE, PLACE)),
    jpeg(segment(0xee, ADOBE)),
  ],
  [
    'a photo with filling before its parts and its end',
    bytes(START, FILL, exif(1), FILL, JFIF, SEEN, FILL, END),
    bytes(START, FILL, FILL, JFIF, SEEN, FILL, END),
  ],
  ['a photo without an end', bytes(START, exif(1), SEEN), bytes(START, SEEN)],
  ['a picture with a text', png(chunk('tEXt', PLACE), chunk('eXIf', PLACE)), png()],
  ['a picture that moves', png(...MOVES, chunk('iTXt', PLACE)), png(...MOVES)],
  ['a picture with something behind it', bytes(png(), PLACE), png()],
  [
    'a WebP',
    riff(
      'WEBP',
      part('VP8X', '\x1c\0\0\0size'),
      part('VP8 ', 'seen!'),
      part('EXIF', PLACE),
      part('XMP ', PLACE),
    ),
    riff('WEBP', part('VP8X', '\x10\0\0\0size'), part('VP8 ', 'seen!')),
  ],
  [
    'a WebP that moves',
    riff(
      'WEBP',
      part('ANIM', 'loop'),
      part('ANMF', 'one'),
      part('ANMF', 'two'),
      part('XMP ', PLACE),
    ),
    riff('WEBP', part('ANIM', 'loop'), part('ANMF', 'one'), part('ANMF', 'two')),
  ],
  [
    'a WebP with something behind it',
    bytes(riff('WEBP', part('VP8L', 'seen')), PLACE),
    riff('WEBP', part('VP8L', 'seen')),
  ],
])('%s loses its notes and nothing else', (_, file, expected) => {
  expect(carriesNotes(file)).toBe(true);
  expect(withoutNotes(file)).toEqual(expected);
  expect(expected.includes(PLACE)).toBe(false);
  expect(carriesNotes(expected)).toBe(false);
});

test('a picture that is not a JPEG still stands upright too', () => {
  const note = exif(6).subarray(10);
  const picture = png(chunk('eXIf', upright(6)));
  expect(withoutNotes(png(chunk('eXIf', note)))).toEqual(picture);

  const webp = (settings: string, ...notes: Buffer[]) =>
    riff('WEBP', part('VP8X', `${settings}\0\0\0size`), part('VP8 ', 'seen!'), ...notes);
  const left = webp('\x18', part('EXIF', upright(6)));
  for (const before of ['', 'Exif\0\0'])
    expect(
      withoutNotes(webp('\x1c', part('EXIF', bytes(before, note)), part('XMP ', PLACE))),
    ).toEqual(left);
  for (const clean of [picture, left]) expect(carriesNotes(clean)).toBe(false);
});

test.each([false, true])(
  'a photo taken sideways still stands upright, little end first: %s',
  (little) => {
    const clean = jpeg(segment(0xe1, 'Exif\0\0', upright(6)));
    // The one note left says only which way up, and is not taken for a note again.
    expect(withoutNotes(jpeg(exif(6, little), exif(3)))).toEqual(clean);
    expect(carriesNotes(clean)).toBe(false);
  },
);

test.each([
  ['a kind it does not know', bytes('GIF89a', PLACE)],
  ['a photo cut off before it is seen', bytes(START, exif(1), JFIF)],
  ['a photo cut off inside a part', bytes(START, exif(1)).subarray(0, 40)],
  ['a photo that starts twice', bytes(START, START, exif(1), SEEN, END)],
  ['a photo with a part no JPEG has', bytes(START, segment(0x05, 'what'), exif(1), SEEN, END)],
  ['a picture without an end', png(chunk('tEXt', PLACE)).subarray(0, -12)],
  ['a picture with a damaged name', png(chunk('t\0Xt', PLACE))],
  [
    'a WebP that is not all there',
    riff('WEBP', part('VP8 ', 'seen'), part('XMP ', PLACE)).subarray(0, -4),
  ],
  [
    'a WebP with a part that is too long',
    riff('WEBP', part('VP8 ', 'seen'), part('XMP ', PLACE, 900)),
  ],
  ['a WebP with nothing to see', riff('WEBP', part('XMP ', PLACE))],
])('%s is left alone, and said to be closed', (_, file) => {
  expect(withoutNotes(file)).toBeUndefined();
  expect(carriesNotes(file)).toBe(false);
  expect(isClosed('photo.JPG', file)).toBe(true);
  expect(isClosed('font.woff2', file)).toBe(false);
});

test('no picture that breaks off anywhere stops the check', () => {
  for (const whole of [jpeg(exif(6)), png(chunk('eXIf', exif(6).subarray(4)))])
    for (let end = 0; end < whole.length; end++)
      expect(() => withoutNotes(whole.subarray(0, end))).not.toThrow();
});
