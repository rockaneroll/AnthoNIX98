import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { sources } from '../../music.config.ts';
import { site } from '../../site.config.ts';
import type { MusicSource } from '../../src/music/source.ts';
import { checkMusic, place, type Track } from '../../src/music/tape.ts';
import { spokenTime, timeText } from '../../src/music/time.ts';
import { sentence, type Said } from '../../src/music/words.ts';

const tracks: readonly Track[] = [
  { title: 'One', artist: 'A', file: 'one.mp3' },
  { title: 'Two', artist: 'B', file: 'this & that, 100% + ñandú.ogg' },
  { title: 'Three', artist: 'C', source: 'Radio', song: '33' },
];
const source = (name: string): MusicSource => ({
  name,
  open: () => {
    throw new Error('Nothing plays here');
  },
});
const radio = source('Radio');

test('a tape with a wrong address or a song twice says what is wrong', () => {
  const check = (...songs: readonly unknown[]) =>
    checkMusic({ title: 'Tape', tracks: songs as readonly Track[] }, [radio]);
  expect(() => check(...tracks)).not.toThrow();
  expect(() => check()).not.toThrow();
  const named = { title: 'x', artist: 'y' };
  for (const file of [
    'https://you.example/a.mp3',
    'music/a.mp3',
    '../a.mp3',
    '/a.mp3',
    'a\\b.mp3',
    '.mp3',
    'song',
    'side#2.mp3',
    'who?.mp3',
  ])
    expect(() => check({ ...named, file }), file).toThrow('is not the name of a file');
  for (const song of [named, { ...named, file: '' }])
    expect(() => check(song)).toThrow('"x" needs a file');
  expect(() => check({ ...named, source: 'Tapes', song: '1' })).toThrow(
    'music.config.ts has none of that name',
  );
  expect(() => check({ ...named, source: 'Radio', song: '' })).toThrow('does not say which song');
  expect(() => check({ ...named, source: 'Radio', song: '1', file: 'a.mp3' })).toThrow(
    'a file and a source',
  );
  for (const song of tracks) expect(() => check(...tracks, song)).toThrow('twice');
  expect(() => checkMusic({ title: ' ', tracks: [] })).toThrow('title');
});

test('a song by its old video id is told what to do now', () => {
  const old = { title: 'x', artist: 'y', youtube: 'AAAAAAAAAAA' } as unknown as Track;
  expect(() => checkMusic({ title: 'Tape', tracks: [old] })).toThrow(
    '"x" has a youtube id. Songs are files now: put one you may publish into public/music/ and name it with file.',
  );
});

test('each song goes to the player of its source, and a file to the browser’s own', () => {
  const files = source('this site');
  expect(place(tracks, files, [source('Other'), radio])).toEqual([
    { source: files, song: 'one.mp3' },
    { source: files, song: 'this & that, 100% + ñandú.ogg' },
    { source: radio, song: '33' },
  ]);
});

test('the tape of this site is in order', () => {
  expect(() => checkMusic(site.music, sources)).not.toThrow();
  for (const track of site.music.tracks)
    if ('file' in track)
      expect(existsSync(`public/music/${track.file}`), `public/music/${track.file}`).toBe(true);
});

test('times are shown as a 1998 deck shows them, and read out in words', () => {
  expect(timeText(83)).toBe('01:23');
  expect(timeText(83.9)).toBe('01:23');
  expect(timeText(0)).toBe('00:00');
  expect(timeText(undefined)).toBe('--:--');
  expect(spokenTime(83)).toBe('1 minute 23 seconds');
  expect(spokenTime(60)).toBe('1 minute');
  expect(spokenTime(1)).toBe('1 second');
  expect(spokenTime(0)).toBe('0 seconds');
  expect(spokenTime(291.7)).toBe('4 minutes 51 seconds');
});

test('the window never names where the songs come from, and has a sentence for every error', () => {
  expect(readFileSync('src/music/words.ts', 'utf8')).not.toMatch(/youtube/i);
  const songs = [{ title: 'Low Water', artist: 'Tide Tables' }];
  const all: Said[] = [
    { kind: 'ready' },
    { kind: 'empty' },
    { kind: 'loading', index: 0 },
    { kind: 'playing', index: 0 },
    { kind: 'paused' },
    { kind: 'stopped' },
    { kind: 'ended' },
    { kind: 'not-started' },
    { kind: 'no-answer' },
    { kind: 'sound-off' },
    ...['', 'the file is damaged'].map((reason) => ({
      kind: 'refused' as const,
      index: 0,
      reason,
    })),
  ];
  for (const said of all) {
    const text = sentence(said, songs);
    expect(text, said.kind).toMatch(/\S/);
    expect(text, said.kind).not.toMatch(/youtube|mp3|kbps|khz|stereo/i);
  }
  const refused = (reason: string) => sentence({ kind: 'refused', index: 0, reason }, songs);
  expect(refused('the file is damaged')).toBe(
    'Cannot play here (the file is damaged): “Low Water”',
  );
  expect(refused('')).toBe('Cannot play here: “Low Water”');
  expect(sentence({ kind: 'playing', index: 0 }, songs)).toBe('Playing: Low Water, Tide Tables');
  expect(sentence({ kind: 'loading', index: 0 }, songs)).toBe('Loading Low Water…');
  expect(sentence({ kind: 'not-started' }, songs)).toBe('Not started yet. Press Play again.');
  expect(sentence({ kind: 'no-answer' }, songs)).toBe('No answer from the player.');
  // Mute is a check box, as in the volume control of 1998.
  expect(sentence({ kind: 'sound-off' }, songs)).toBe(
    'The sound is off. Uncheck Mute to turn it on.',
  );
});
