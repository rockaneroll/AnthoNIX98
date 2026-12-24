import type { HtmlTagDescriptor } from 'vite';
import type { AssistantConfig, SiteConfig } from '../../src/public.ts';
import { readBlocks } from '../../src/ui/blocks.ts';

type Site = Pick<SiteConfig, 'name' | 'description' | 'about' | 'links'> & {
  readonly assistant: Pick<AssistantConfig, 'title' | 'greeting' | 'facts'>;
};

/** Text as it stands in a page: what looks like markup is shown, not followed. */
export const escaped = (text: string) =>
  text.replace(/[&<>]/g, (sign) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[sign] ?? sign);

const tag = (name: string, children: string | HtmlTagDescriptor[], attrs = {}) => ({
  tag: name,
  attrs,
  children: typeof children === 'string' ? escaped(children) : children,
});

/** A fact, laid out as the assistant lays it out. */
const laidOut = (text: string) =>
  readBlocks(text).map((block) => {
    if (block.kind === 'list')
      return tag(
        'ul',
        block.items.map((item) => tag('li', item)),
      );
    return tag(block.kind === 'heading' ? 'h4' : 'p', block.text);
  });

/**
 * What the site says, in the page itself. The desktop is built by a script, and most programs that read pages for an
 * AI run none; nor does every search engine wait for one. They find the same words here that the About window and the
 * assistant show, and so does a visitor whose browser runs no scripts. The desktop takes it away when it opens.
 */
export function pageText(site: Site): HtmlTagDescriptor {
  const { assistant, about = [], links = [] } = site;
  const facts = assistant.facts.filter(({ found }) => !found);
  return {
    ...tag(
      'article',
      [
        tag('h1', site.name),
        tag('p', site.description),
        ...(links.length
          ? [
              tag(
                'ul',
                links.map(({ label, url }) => tag('li', [tag('a', label, { href: url })])),
              ),
            ]
          : []),
        ...about.map((paragraph) => tag('p', paragraph)),
        tag('h2', assistant.title),
        tag('p', assistant.greeting),
        tag('p', 'The desktop needs JavaScript. These are the facts it answers from:'),
        ...facts.flatMap(({ title, text }) => [tag('h3', title), ...laidOut(text)]),
      ],
      { class: 'page-text prose' },
    ),
    injectTo: 'body-prepend',
  };
}
