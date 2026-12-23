import { expect, test } from 'vitest';
import { site } from '../../site.config.ts';
import { story } from '../../story.config.ts';

test('the story says that it is made up', () => {
  const told = story.paragraphs.length + Object.keys(story.files).length;
  // A copy may have no story at all.
  expect(story.label.trim() || !told).toBeTruthy();
});

test('start-up lines fit a phone, and file names fit the drive', () => {
  for (const line of story.boot) expect(line.length, line).toBeLessThanOrEqual(37);
  for (const name of Object.keys(story.files))
    expect(name).toMatch(/^[A-Z0-9]{1,8}\.[A-Z0-9]{1,3}$/);
});

test('a start-up screen that mentions the tape counts its songs right', () => {
  const count = site.music.tracks.length;
  const deck = story.boot.filter((line) => line.startsWith('Tape deck'));
  // Whoever writes a start-up text of their own may leave the line out.
  for (const line of deck)
    expect(line).toMatch(new RegExp(` ${count} song${count === 1 ? '' : 's'}$`));
});
