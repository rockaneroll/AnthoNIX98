import { expect, test } from 'vitest';
import { pageText } from '../../scripts/lib/page-text.ts';
import { example } from '../support/example.ts';

const site = {
  name: 'Test Desk',
  description: 'A desktop that only the tests see.',
  assistant: example,
};
/** Every tag in it, from the outside in, as [name, text]. */
const tags = (node: ReturnType<typeof pageText>): [string, string][] => [
  [node.tag, typeof node.children === 'string' ? node.children : ''],
  ...(Array.isArray(node.children) ? node.children.flatMap(tags) : []),
];
const texts = (...parts: Parameters<typeof pageText>) =>
  tags(pageText(...parts)).map(([, text]) => text);

test('the page says what the site and its assistant say, facts included', () => {
  const all = texts({ ...site, about: ['One.', 'Two.'] });
  for (const said of [site.name, site.description, 'One.', 'Two.', example.title, example.greeting])
    expect(all).toContain(said);
  for (const { title } of example.facts) expect(all).toContain(title);
  expect(tags(pageText(site)).filter(([name]) => name === 'h1')).toHaveLength(1);
});

test('what the weekly job found stays out of it, because the owner did not write it', () => {
  const found = { title: 'quillwort', keywords: [], text: 'Grows marsh plants.', found: true };
  const all = texts({ ...site, assistant: { ...example, facts: [...example.facts, found] } });
  expect(all.join()).not.toContain('quillwort');
});

test('a list in a fact is a list, and what looks like markup is text', () => {
  const fact = { title: 'A <b>bold</b> one', keywords: [], text: 'First.\n- one & two\n- <i>' };
  const all = tags(pageText({ ...site, assistant: { ...example, facts: [fact] } }));
  expect(all.slice(-5)).toEqual([
    ['h3', 'A &lt;b&gt;bold&lt;/b&gt; one'],
    ['p', 'First.'],
    ['ul', ''],
    ['li', 'one &amp; two'],
    ['li', '&lt;i&gt;'],
  ]);
});

test('a site that sets neither text nor links gets no empty list for them', () => {
  const plain = tags(pageText({ ...site, assistant: { ...example, facts: [] } }));
  expect(plain.map(([name]) => name)).toEqual(['article', 'h1', 'p', 'h2', 'p', 'p']);
});
