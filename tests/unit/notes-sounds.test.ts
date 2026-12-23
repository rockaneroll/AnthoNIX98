import { expect, test } from 'vitest';
import { credits } from '../../scripts/lib/credits.ts';
import { carriesNotes, withoutNotes } from '../../scripts/lib/notes.ts';
import { PLACE, SOUND, apeTag, bytes, newTag, oldTag, part, riff } from '../support/media.ts';

const tag = newTag(3, bytes(PLACE));
const footed = bytes(newTag(4, bytes(PLACE), 0x10), '3DI', [4, 0, 0x10, 0, 0, 0, PLACE.length]);
const ape = apeTag(['Artist', PLACE]);
const words = bytes('LYRICSBEGIN', PLACE, '000032LYRICS200');
const FORM = part('fmt ', 'form');
const wav = (...parts: Buffer[]) => riff('WAVE', FORM, ...parts);
const open = (size: number) => bytes(part('data', '', size), 'all the rest is sound.');

test.each([
  ['tags before and behind', bytes(tag, SOUND, oldTag())],
  ['two tags before', bytes(tag, tag, SOUND)],
  ['a tag with a foot before', bytes(footed, SOUND)],
  ['a tag with a foot behind', bytes(SOUND, footed)],
  ['an APE tag before', bytes('APETAGEX', Buffer.alloc(24), ape, SOUND)],
  ['every kind of tag behind', bytes(SOUND, ape, words, oldTag())],
  ['two old tags', bytes(SOUND, oldTag(), oldTag())],
  ['an old tag and a few bytes more', bytes(SOUND, oldTag(), '\0\0\0')],
  ['a longer old tag', bytes(SOUND, 'TAG+', PLACE.padEnd(223, '\0'), oldTag())],
])('a song with %s loses them and nothing else', (_, file) => {
  expect(carriesNotes(file)).toBe(true);
  expect(withoutNotes(file)).toEqual(SOUND);
  expect(carriesNotes(SOUND)).toBe(false);
});

test('two songs that were joined lose the tags between them, and damaged sound stays', () => {
  expect(withoutNotes(bytes(SOUND, oldTag(), tag, SOUND))).toEqual(bytes(SOUND, SOUND));
  const damaged = bytes(SOUND, 'not a piece of sound', SOUND);
  expect(withoutNotes(bytes(tag, damaged))).toEqual(damaged);
  const cut = SOUND.subarray(0, -100);
  expect(withoutNotes(bytes(tag, cut))).toEqual(cut);
  expect(withoutNotes(bytes(cut, oldTag()))).toEqual(cut);
});

test.each([
  [
    'notes before its sound',
    wav(part('LIST', PLACE), part('data', 'heard')),
    wav(part('data', 'heard')),
  ],
  ['notes behind it', wav(part('data', 'heard'), part('id3 ', PLACE)), wav(part('data', 'heard'))],
  ['something behind its end', bytes(wav(part('data', 'even')), PLACE), wav(part('data', 'even'))],
  ['a length nobody filled in', wav(part('LIST', PLACE), open(0)), wav(open(0))],
  ['a length that is too long', wav(part('LIST', PLACE), open(0xffffffff)), wav(open(0xffffffff))],
])('a recording with %s loses them and nothing else', (_, file, expected) => {
  expect(carriesNotes(file)).toBe(true);
  expect(withoutNotes(file)).toEqual(expected);
  expect(carriesNotes(expected)).toBe(false);
});

test('a recording with an odd length and no filling is left as it is', () => {
  const file = wav(part('data', 'heard')).subarray(0, -1);
  expect(withoutNotes(file)).toEqual(file);
  const more = bytes(file, part('LIST', PLACE));
  expect(withoutNotes(more)?.includes('heard')).toBe(true);
  expect(withoutNotes(more)?.includes(PLACE)).toBe(false);
});

test.each([
  ['a song with a damaged size', bytes('ID3\x03\0\0', [0, 0, 0, 200], PLACE, SOUND)],
  ['a tag with no song', bytes(tag, oldTag())],
  ['a recording longer than 4 GB', bytes('RF64\0\0\0\0WAVE', part('LIST', PLACE), FORM)],
  ['a recording damaged before its sound', wav(part('LIST', PLACE, 900), part('data', 'heard'))],
  ['a recording with no sound', wav(part('LIST', PLACE))],
])('%s is left alone', (_, file) => {
  expect(withoutNotes(file)).toBeUndefined();
  expect(carriesNotes(file)).toBe(false);
});

test('no song that breaks off anywhere stops the check', () => {
  for (const whole of [bytes(footed, SOUND, ape, oldTag()), wav(part('LIST', PLACE), open(0))])
    for (let end = 0; end < whole.length; end++)
      expect(() => [
        withoutNotes(whole.subarray(0, end)),
        credits(whole.subarray(0, end)),
      ]).not.toThrow();
});

const LIND = '\u6797 Lind';
const wide = Buffer.from(LIND, 'utf16le');
const frame = (version: number, name: string, kind: number, letters: Buffer, flags = 0) => {
  const size = letters.length + 1;
  return bytes(name, version === 2 ? [0, 0, size] : [0, 0, 0, size, 0, flags], [kind], letters);
};
/** A zero behind each 0xff, as a tag has it that no player may take for sound. */
const hidden = (data: Buffer) => bytes(data.toString('latin1').replaceAll('\xff', '\xff\0'));

test.each([
  ['the oldest of the new tags', newTag(2, frame(2, 'TP1', 0, bytes('K\xf6ln'))), ['K\xf6ln']],
  ['two bytes a letter', newTag(3, frame(3, 'TPE1', 1, bytes([0xff, 0xfe], wide))), [LIND]],
  ['the high byte first', newTag(4, frame(4, 'TPE1', 2, Buffer.from(wide).swap16())), [LIND]],
  [
    'zeros put in, in the whole tag',
    newTag(3, hidden(frame(3, 'TPE1', 1, bytes([0xff, 0xfe], wide))), 0x80),
    [LIND],
  ],
  [
    'zeros put in, in one frame',
    newTag(4, frame(4, 'TPE1', 1, bytes([0xff, 0, 0xfe], wide), 2)),
    [LIND],
  ],
  [
    'another frame first, and signs that move the cursor',
    newTag(
      4,
      bytes(frame(4, 'TXXX', 3, bytes('TPE1')), frame(4, 'TIT2', 3, bytes('Slow\x1b[2J\nGlaze'))),
    ),
    ['Slow [2J Glaze'],
  ],
])('whom a song names is read out with %s', (_, before, names) => {
  expect(credits(bytes(before, SOUND))).toEqual(names);
});

test('whom a song names is read out behind it too, each name once', () => {
  expect(credits(bytes(SOUND, oldTag('Lind')))).toEqual(['Lind', 'Slow Glaze']);
  const both = apeTag(['Artist', LIND], ['Title', 'Slow Glaze, take two']);
  expect(credits(bytes(SOUND, both, oldTag(LIND)))).toContain(LIND);
  expect(credits(bytes(SOUND, both, oldTag('Lind')))).toEqual([
    LIND,
    'Slow Glaze, take two',
    'Lind',
  ]);
  expect(credits(SOUND)).toEqual([]);
});

test.each([
  ['in one byte a letter', bytes('K\xf6ln')],
  ['in UTF-8', Buffer.from('K\xf6ln')],
])('whom a recording names is read out %s', (_, letters) => {
  const list = part('LIST', bytes('INFO', part('IART', letters)));
  expect(credits(wav(list, part('data', 'heard')))).toEqual(['K\xf6ln']);
});
