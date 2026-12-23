import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { expect, test } from 'vitest';

const DOCUMENTS = globSync(['*.md', 'docs/*.md']);

const slug = (heading: string) =>
  heading
    .toLowerCase()
    .replace(/[^\p{L}\p{N} -]/gu, '')
    .trim()
    .replaceAll(' ', '-');
const headings = (file: string) =>
  [...readFileSync(file, 'utf8').matchAll(/^#+ (.+)$/gm)].map(([, text = '']) => slug(text));

test('every link from one document to another file or heading works', () => {
  for (const file of DOCUMENTS) {
    const text = readFileSync(file, 'utf8');
    for (const [, link = ''] of text.matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
      // A page of the repository on GitHub, whoever's copy it is.
      if (/^\.\.\/\.\.\/(?:issues|security)\//.test(link)) continue;
      const [path = '', heading] = link.split('#');
      const target = path ? join(dirname(file), path) : file;
      expect(existsSync(target), `${file} → ${link}`).toBe(true);
      if (heading) expect(headings(target), `${file} → ${link}`).toContain(heading);
    }
  }
});

test('every command a document tells you to run exists', () => {
  const { scripts } = JSON.parse(readFileSync('package.json', 'utf8')) as {
    scripts: Record<string, string>;
  };
  for (const file of DOCUMENTS) {
    for (const [, name = ''] of readFileSync(file, 'utf8').matchAll(/npm run ([\w:]+)/g))
      expect(Object.keys(scripts), `${file}: ${name}`).toContain(name);
  }
});

test('the example window in docs/windows.md is the one the browser tests open', () => {
  const block =
    /^ {3}```ts\n([\s\S]*?)^ {3}```/m.exec(readFileSync('docs/windows.md', 'utf8'))?.[1] ?? '';
  const tested = readFileSync('tests/support/config/windows/countdown.ts', 'utf8');
  expect(block.replace(/^ {3}/gm, '')).toBe(tested.replace('../../../../src/', '../src/'));
});

test('docs/windows.md names every icon, colour letter and file of the interface', async () => {
  const { ICONS } = await import('../../src/icons/pixel.ts');
  const text = readFileSync('docs/windows.md', 'utf8');
  for (const name of [...Object.keys(ICONS), 'copyButton', 'createGauge', 'windows.config.ts'])
    expect(text, name).toContain(`\`${name}`);
});
