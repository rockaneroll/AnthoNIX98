import { expect, test } from 'vitest';
import { site } from '../../site.config.ts';
import { story } from '../../story.config.ts';

test('the story says that it is made up', () => {
  expect(story.label.trim()).not.toBe('');
});

test('start-up lines fit a phone, and file names fit the drive', () => {
  for (const line of story.boot) expect(line.length, line).toBeLessThanOrEqual(37);
  for (const name of Object.keys(story.files))
    expect(name).toMatch(/^[A-Z0-9]{1,8}\.[A-Z0-9]{1,3}$/);
});

test('the start-up screen counts the songs on the tape', () => {
  const count = site.music.tracks.length;
  const deck = story.boot.filter((line) => line.startsWith('Tape deck'));
  // An empty tape is not mentioned.
  expect(deck).toEqual(count ? [`Tape deck ........ ${count} song${count === 1 ? '' : 's'}`] : []);
});
