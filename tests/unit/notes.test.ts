import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { sha256 } from '../../scripts/lib/rules.ts';
import { PLACE, SOUND, bytes, exif, jpeg, newTag, part, riff } from '../support/media.ts';

// What the commands do with a file that carries notes. The files themselves are in the two tests beside this one.
let copy: string;
const run = (script: string, args: string[] = [], identity = '') => {
  const { status, stdout, stderr } = spawnSync('node', [resolve(`scripts/${script}.ts`), ...args], {
    cwd: copy,
    encoding: 'utf8',
    env: { ...process.env, REQUIRE_GITLEAKS: '', SCAN_IDENTITY: identity },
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
  expect(run('list-asset', ['sea.jpg', 'My photo', 'All rights reserved']).output).toContain(
    'Hidden notes were taken out of the file',
  );
  expect(readFileSync(join(copy, 'sea.jpg'))).toEqual(jpeg());
  commit('photo');
  expect(run('scan')).toMatchObject({ ok: true });
  writeFileSync(join(copy, 'sea.gif'), bytes('GIF89a\0', PLACE));
  expect(run('list-asset', ['sea.gif', 'Mine', 'MIT']).output).toContain('cannot be looked for');
});

test('listing a song reads out whom its notes name before it takes them out', () => {
  const named = part('LIST', bytes('INFO', part('IART', 'Lind')));
  const artist = bytes('TPE1', [0, 0, 0, 5, 0, 0, 3], 'Lind');
  writeFileSync(join(copy, 'song.mp3'), bytes(newTag(4, artist), SOUND));
  writeFileSync(join(copy, 'song.wav'), riff('WAVE', named, part('data', 'heard')));
  const listed = (file: string) => run('list-asset', [file, 'Mine', 'MIT']).output;
  expect(listed('song.mp3')).toContain('They named: Lind.');
  expect(readFileSync(join(copy, 'song.mp3'))).toEqual(SOUND);
  expect(listed('song.wav')).toContain('They named: Lind.');
  // A second look finds nothing left to read out.
  expect(listed('song.mp3')).not.toContain('named');
});

test('the build publishes a photo without its notes, whoever put it there and wherever', () => {
  // A folder with a dot, and a file without one.
  const inside = join(copy, 'public', 'v1.0');
  mkdirSync(inside, { recursive: true });
  for (const name of ['sea.jpg', 'sea']) writeFileSync(join(inside, name), jpeg(exif(1)));
  writeFileSync(join(inside, 'sea.gif'), bytes('GIF89a', PLACE));
  const places = { publicDir: join(copy, 'public'), build: { outDir: join(copy, 'out') } };
  const env = { ...process.env, VITEST: '' };
  const { stderr } = spawnSync(
    'node',
    ['--input-type=module', '-e', `await (await import('vite')).build(${JSON.stringify(places)})`],
    { encoding: 'utf8', env },
  );
  for (const name of ['sea.jpg', 'sea'])
    expect(readFileSync(join(copy, 'out/v1.0', name))).toEqual(jpeg());
  expect(stderr).toContain('sea.jpg carried hidden notes');
  expect(stderr).toContain('sea.gif is published as it is');
});

test('a photo that still carries notes stops the scan, and one in the history is only named', () => {
  writeFileSync(join(copy, 'sea.jpg'), jpeg(exif(1)));
  commit('photo');
  expect(run('scan').output).toMatch(/^sea\.jpg {2}media carries hidden notes/m);
  // Listed by hand on another day, then cleaned.
  const listed = readFileSync(join(copy, 'sea.jpg'));
  run('list-asset', ['sea.jpg', 'My photo', 'All rights reserved']);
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
  // The original repository takes none, also not in its history.
  expect(run('scan', [], 'strict').output).toMatch(/history \w+ sea\.jpg {2}media carries hidden/);
});

test('a file that nobody can look through is named, and does not stop the scan', () => {
  writeFileSync(join(copy, 'sea.gif'), bytes('GIF89a\0', PLACE));
  run('list-asset', ['sea.gif', 'Mine', 'MIT']);
  commit('picture');
  const { ok, output } = run('scan');
  expect(output).toContain('sea.gif  cannot be looked through for hidden notes');
  expect(ok).toBe(true);
});
