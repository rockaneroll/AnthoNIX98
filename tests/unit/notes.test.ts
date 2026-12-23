import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { crc32 } from 'node:zlib';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { carriesNotes, withoutNotes } from '../../scripts/lib/notes.ts';
import { sha256 } from '../../scripts/lib/rules.ts';

// Small files put together here. What nobody should learn from them is always this place.
const PLACE = 'Quay 4, taken at home';
const bytes = (...parts: (string | number[] | Buffer)[]) =>
  Buffer.concat(
    parts.map((part) =>
      typeof part === 'string' ? Buffer.from(part, 'latin1') : Buffer.from(part),
    ),
  );

const segment = (marker: number, body: Buffer) => {
  const size = body.length + 2;
  return bytes([0xff, marker, size >> 8, size & 255], body);
};
/** What a phone writes: which way up, then the rest. In either order of bytes. */
const exif = (way: number, little = false) =>
  segment(
    0xe1,
    little
      ? bytes('Exif\0\0II*\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0', [way, 0, 0, 0], PLACE)
      : bytes('Exif\0\0MM\0*\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01\0', [way, 0, 0], PLACE),
  );
const JFIF = segment(0xe0, bytes('JFIF\0\x01\x01'));
const COLOURS = segment(0xe2, bytes('ICC_PROFILE\0\x01\x01colours'));
// Two scans, with a byte that only looks like a marker and a restart inside, and the end of the picture.
const SEEN = bytes(
  segment(0xdb, bytes('table')),
  segment(0xda, bytes('scan')),
  [1, 2, 0xff, 0, 3, 0xff, 0xd0, 4],
  segment(0xda, bytes('scan')),
  [5, 6, 0xff, 0xd9],
);
const jpeg = (...notes: Buffer[]) => bytes([0xff, 0xd8], JFIF, ...notes, COLOURS, SEEN);

const chunk = (name: string, body: string) => {
  const size = Buffer.alloc(4);
  size.writeUInt32BE(body.length);
  return bytes(size, name, body, 'crc!');
};
const png = (...notes: Buffer[]) =>
  bytes(
    '\x89PNG\r\n\x1a\n',
    chunk('IHDR', 'size'),
    ...notes,
    chunk('IDAT', 'seen'),
    chunk('IEND', ''),
  );

const part = (name: string, body: string) => {
  const size = Buffer.alloc(4);
  size.writeUInt32LE(body.length);
  return bytes(name, size, body, body.length % 2 ? '\0' : '');
};
const riff = (kind: string, ...parts: Buffer[]) => {
  const size = Buffer.alloc(4);
  size.writeUInt32LE(parts.reduce((sum, { length }) => sum + length, 4));
  return bytes('RIFF', size, kind, ...parts);
};

const SOUND = bytes([0xff, 0xfb, 0x90, 0], 'heard '.repeat(40));
const tag = bytes('ID3\x04\0\0\0\0\0', [PLACE.length], PLACE);
const oldTag = bytes('TAG', PLACE.padEnd(125, '\0'));

test.each([
  ['a photo with a place', jpeg(exif(1)), jpeg()],
  [
    'a photo with a comment and XMP',
    jpeg(
      segment(0xfe, bytes(PLACE)),
      segment(0xe1, bytes('http://ns.adobe.com/xap/1.0/\0', PLACE)),
    ),
    jpeg(),
  ],
  ['a photo with a film behind it', bytes(jpeg(), PLACE), jpeg()],
  ['a picture with a text', png(chunk('tEXt', PLACE), chunk('eXIf', PLACE)), png()],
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
    'a recording',
    riff('WAVE', part('fmt ', 'form'), part('LIST', PLACE), part('data', 'heard')),
    riff('WAVE', part('fmt ', 'form'), part('data', 'heard')),
  ],
  ['a song with new and old tags', bytes(tag, SOUND, oldTag), SOUND],
])('%s loses its notes and nothing else', (_, file, expected) => {
  expect(carriesNotes(file)).toBe(true);
  const clean = withoutNotes(file);
  expect(clean).toEqual(expected);
  expect(clean?.includes(PLACE)).toBe(false);
  expect(carriesNotes(expected)).toBe(false);
});

/** All that is left of a note: which way up. */
const turned = bytes('MM\0*\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01\0', [6, 0, 0, 0, 0, 0, 0]);

test('a picture that is not a JPEG still stands upright too', () => {
  const note = exif(6).subarray(10).toString('latin1');
  const picture = withoutNotes(png(chunk('eXIf', note)));
  const size = Buffer.from([0, 0, 0, turned.length]);
  const body = bytes('eXIf', turned);
  const sum = Buffer.alloc(4);
  sum.writeUInt32BE(crc32(body));
  expect(picture).toEqual(png(bytes(size, body, sum)));

  const webp = (settings: string, ...notes: Buffer[]) =>
    riff('WEBP', part('VP8X', `${settings}\0\0\0size`), part('VP8 ', 'seen!'), ...notes);
  const left = part('EXIF', turned.toString('latin1'));
  for (const before of ['', 'Exif\0\0'])
    expect(withoutNotes(webp('\x1c', part('EXIF', before + note), part('XMP ', PLACE)))).toEqual(
      webp('\x18', left),
    );
  for (const clean of [picture, webp('\x18', left)])
    expect(carriesNotes(clean ?? bytes())).toBe(false);
});

test.each([false, true])(
  'a photo taken sideways still stands upright, little end first: %s',
  (little) => {
    const clean = withoutNotes(jpeg(exif(6, little), exif(3)));
    expect(clean?.includes(PLACE)).toBe(false);
    // The one note left says only which way up, and is not taken for a note again.
    expect(clean).toEqual(jpeg(segment(0xe1, bytes('Exif\0\0', turned))));
    expect(carriesNotes(clean ?? jpeg(exif(1)))).toBe(false);
  },
);

test('a kind of file it does not know is left alone, and so is a broken one', () => {
  expect(withoutNotes(bytes('GIF89a', PLACE))).toBeUndefined();
  expect(carriesNotes(bytes('plain text'))).toBe(false);
  for (const whole of [
    jpeg(exif(6)),
    png(chunk('tEXt', PLACE)),
    riff('WAVE', part('LIST', PLACE)),
    bytes(tag, oldTag),
  ])
    for (let end = 0; end < whole.length; end++)
      expect(() => withoutNotes(whole.subarray(0, end))).not.toThrow();
});

let copy: string;
const run = (script: string, ...args: string[]) => {
  const { status, stdout, stderr } = spawnSync('node', [resolve(`scripts/${script}.ts`), ...args], {
    cwd: copy,
    encoding: 'utf8',
    env: { ...process.env, REQUIRE_GITLEAKS: '', SCAN_IDENTITY: '' },
  });
  return { ok: status === 0, output: stdout + stderr };
};
const git = (...args: string[]) => execFileSync('git', args, { cwd: copy, stdio: 'pipe' });
const commit = (message: string) => {
  git('add', '-A');
  git(
    '-c',
    'user.name=tester',
    '-c',
    'user.email=tester@example.com',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-qm',
    message,
  );
};
beforeEach(() => {
  copy = mkdtempSync(join(tmpdir(), 'notes-'));
  git('init', '-q');
  writeFileSync(join(copy, 'assets.json'), '{ "assets": [] }');
});
afterEach(() => rmSync(copy, { recursive: true, force: true }));

test('listing a photo cleans the file itself, says so, and the scan lets it through', () => {
  writeFileSync(join(copy, 'sea.jpg'), jpeg(exif(1)));
  expect(run('list-asset', 'sea.jpg', 'My photo', 'All rights reserved').output).toMatch(
    /\d+ bytes of hidden notes were taken out/,
  );
  expect(readFileSync(join(copy, 'sea.jpg'))).toEqual(jpeg());
  commit('photo');
  expect(run('scan')).toMatchObject({ ok: true });
  writeFileSync(join(copy, 'sea.gif'), bytes('GIF89a\0', PLACE));
  expect(run('list-asset', 'sea.gif', 'Mine', 'MIT').output).toContain('cannot be looked for');
});

test('listing a song reads out whom its notes name before it takes them out', () => {
  // The same name as three kinds of tag write it.
  const frame = (name: string, kind: number, letters: Buffer) =>
    bytes(name, [0, 0, 0, letters.length + 1, 0, 0, kind], letters);
  const wide = Buffer.from('\ufeff林 Lind', 'utf16le');
  const frames = bytes(
    frame('TPE1', 1, wide),
    frame('TIT2', 3, Buffer.from('Slow Glaze')),
    frame('TCOP', 0, bytes('1985 K\xf6ln')),
  );
  writeFileSync(join(copy, 'song.mp3'), bytes('ID3\x04\0\0\0\0\0', [frames.length], frames, SOUND));
  writeFileSync(
    join(copy, 'song.wav'),
    riff('WAVE', part('fmt ', 'form'), part('LIST', `INFO${part('IART', 'Lind').toString()}`)),
  );
  const listed = (file: string) => run('list-asset', file, 'Mine', 'MIT').output;
  expect(listed('song.mp3')).toContain('They named: 林 Lind, Slow Glaze, 1985 Köln.');
  expect(readFileSync(join(copy, 'song.mp3'))).toEqual(SOUND);
  expect(listed('song.wav')).toContain('They named: Lind.');
  // A second look finds nothing left to read out.
  expect(listed('song.mp3')).not.toContain('named');
});

test('the build publishes a photo without its notes, whoever put it there', () => {
  mkdirSync(join(copy, 'public'));
  writeFileSync(join(copy, 'public/sea.jpg'), jpeg(exif(1)));
  const places = { publicDir: join(copy, 'public'), build: { outDir: join(copy, 'out') } };
  const env = { ...process.env, VITEST: '' };
  const { stderr } = spawnSync(
    'node',
    ['--input-type=module', '-e', `await (await import('vite')).build(${JSON.stringify(places)})`],
    { encoding: 'utf8', env },
  );
  expect(readFileSync(join(copy, 'out/sea.jpg'))).toEqual(jpeg());
  expect(stderr).toContain('sea.jpg carried hidden notes');
});

test('a photo that still carries notes stops the scan, and one in the history is only named', () => {
  writeFileSync(join(copy, 'sea.jpg'), jpeg(exif(1)));
  commit('photo');
  expect(run('scan').output).toMatch(/^sea\.jpg {2}media carries hidden notes/m);
  // Listed by hand on another day, then cleaned.
  const listed = readFileSync(join(copy, 'sea.jpg'));
  run('list-asset', 'sea.jpg', 'My photo', 'All rights reserved');
  const list = join(copy, 'assets.json');
  const { assets } = JSON.parse(readFileSync(list, 'utf8')) as { assets: object[] };
  writeFileSync(
    list,
    JSON.stringify({ assets: [...assets, { ...assets[0], sha256: sha256(listed) }] }),
  );
  commit('clean photo');
  const { ok, output } = run('scan');
  expect(output).toMatch(/history \w+ sea\.jpg {2}still carries hidden notes/);
  expect(ok).toBe(true);
});
