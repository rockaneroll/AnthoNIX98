import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';

const FOLDER = '.github/workflows';
const workflows = readdirSync(FOLDER).map((name) => ({
  name,
  text: readFileSync(`${FOLDER}/${name}`, 'utf8'),
}));

const eventsOf = (text: string) => {
  const on = /^on:\n([\s\S]*?)^\S/m.exec(text)?.[1] ?? '';
  return [...on.matchAll(/^ {2}(\w+):/gm)].map(([, event]) => event);
};

test('no workflow can be started by the public, apart from the checks on a pull request', () => {
  const allowed: Record<string, string[]> = {
    'check.yml': ['pull_request', 'push'],
    'pages.yml': ['push', 'workflow_dispatch'],
    'publish.yml': ['workflow_call'],
  };
  // Anything else runs on a schedule or by hand, and on nothing that happens in the repository.
  for (const { name, text } of workflows) {
    const events = eventsOf(text);
    expect(events.length, name).toBeGreaterThan(0);
    for (const event of events)
      expect(allowed[name] ?? ['schedule', 'workflow_dispatch'], `${name}: ${event}`).toContain(
        event,
      );
  }
});

test('the weekly job is on a schedule, and every job says what it may do', () => {
  expect(eventsOf(workflows.find(({ name }) => name === 'weekly.yml')?.text ?? '')).toEqual([
    'schedule',
    'workflow_dispatch',
  ]);
  const read = ['contents: read', 'pages: read'];
  const most = ['contents: read', 'pages: write', 'id-token: write'];
  const allowed: Record<string, Record<string, string[]>> = {
    'pages.yml': { publish: most },
    'weekly.yml': { publish: most },
    'publish.yml': { archive: read, build: read, deploy: ['pages: write', 'id-token: write'] },
  };
  for (const { name, text } of workflows) {
    if (name === 'check.yml') continue;
    const jobs = text
      .slice(text.indexOf('\njobs:'))
      .split(/^ {2}(?=\w[\w-]*:$)/m)
      .slice(1)
      .map((job) => [
        job.slice(0, job.indexOf(':')),
        (/^ {4}permissions:\n((?: {6}.*\n)*)/m.exec(job)?.[1] ?? 'none')
          .trim()
          .split('\n')
          .map((line) => line.trim()),
      ]);
    expect(Object.fromEntries(jobs), name).toEqual(allowed[name]);
  }
});

test('every workflow starts with no more than reading, and only single jobs get more', () => {
  for (const { name, text } of workflows) {
    const top = /^permissions:(.*)\n((?: {2}.*\n)*)/m.exec(text);
    expect(top, name).not.toBeNull();
    expect(`${top?.[1]}${top?.[2]}`, name).not.toContain('write');
    expect(text, name).not.toMatch(/contents: write|write-all/);
  }
});

test('actions are pinned to a commit, and no token is written down', () => {
  for (const { name, text } of workflows) {
    for (const [, used = ''] of text.matchAll(/uses: (\S+)/g))
      expect(used, name).toMatch(/@[0-9a-f]{40}$|^\.\/\.github\/workflows\/[\w-]+\.yml$/);
    expect(text, name).not.toMatch(/secrets\.(?!GITHUB_TOKEN)/);
  }
});

test('a publish brings back the archive that is online before anything else touches it', () => {
  const steps = workflows.find(({ name }) => name === 'publish.yml')?.text ?? '';
  const order = [
    'node scripts/published.ts',
    'node scripts/crawl.ts',
    'upload-artifact@',
    'deploy-pages@',
  ];
  const places = order.map((step) => steps.indexOf(step));
  expect(places).not.toContain(-1);
  expect(places).toEqual([...places].sort((a, b) => a - b));
});

test('the file that proves to Google who owns the site is published here, and never by a copy', () => {
  const steps = workflows.find(({ name }) => name === 'publish.yml')?.text ?? '';
  // The file says its own name, so both have to agree.
  const step =
    /^ {6}- if: github\.repository_id == '\d+'\n {8}run: "printf 'google-site-verification: (google[0-9a-f]+\.html)' > dist\/\1"$/m.exec(
      steps,
    );
  expect(step).not.toBeNull();
  // After the build, which empties the folder, and before the folder is packed.
  expect(step?.index).toBeGreaterThan(steps.indexOf('npm run build'));
  expect(step?.index).toBeLessThan(steps.indexOf('upload-pages-artifact@'));
  // In public/ it would travel with every copy.
  expect(existsSync(`public/${step?.[1]}`)).toBe(false);
});
