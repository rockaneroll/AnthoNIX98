import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { llmsText, oldProxy } from './scripts/lib/llms.ts';
import { isClosed, withoutNotes } from './scripts/lib/notes.ts';
import { pageTags } from './scripts/lib/page-tags.ts';
import { pageText } from './scripts/lib/page-text.ts';

/**
 * The browser tests build a site with the configuration in tests/support/config, so they hold whatever a copy changes.
 */
const EXAMPLE = resolve(import.meta.dirname, 'tests/support/config');
const { site } = process.env.EXAMPLE_SITE
  ? await import('./tests/support/config/site.config.ts')
  : await import('./site.config.ts');
const { story } = process.env.EXAMPLE_SITE
  ? await import('./tests/support/config/story.config.ts')
  : await import('./story.config.ts');

const useExample = (): Plugin => ({
  name: 'use-example',
  enforce: 'pre',
  resolveId(source) {
    const name = /^(?:\.\.\/)+((?:site|story|windows|ai|music)\.config\.ts)$/.exec(source)?.[1];
    return name && process.env.EXAMPLE_SITE ? resolve(EXAMPLE, name) : undefined;
  },
});

const describePage = (): Plugin => ({
  name: 'describe-page',
  transformIndexHtml: () => [...pageTags(site, process.env.SITE_URL), pageText(site)],
});

/** llms.txt, so that an AI agent can read the facts without a server to ask, in a build and on the dev server. */
const forAgents = (): Plugin => ({
  name: 'for-agents',
  buildStart() {
    const warning = oldProxy(site, process.env);
    if (warning) this.warn(warning);
  },
  configureServer(server) {
    server.middlewares.use('/llms.txt', (_, response) => {
      response.setHeader('content-type', 'text/plain; charset=utf-8');
      response.end(llmsText(site, story));
    });
  },
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'llms.txt', source: llmsText(site, story) });
  },
});

/** A photo that was put in on GitHub's own page has passed no check yet, so the build takes out where it was taken. */
const withoutHiddenNotes = (): Plugin => {
  let out = '';
  return {
    name: 'without-hidden-notes',
    apply: 'build',
    configResolved({ root, build }) {
      out = resolve(root, build.outDir);
    },
    closeBundle() {
      for (const entry of readdirSync(out, { recursive: true, withFileTypes: true })) {
        if (!entry.isFile()) continue;
        const path = join(entry.parentPath, entry.name);
        const name = relative(out, path);
        const data = readFileSync(path);
        const clean = withoutNotes(data);
        if (isClosed(name, data))
          this.warn(`${name} is published as it is: it cannot be looked through for hidden notes.`);
        if (!clean || clean.equals(data)) continue;
        writeFileSync(path, clean);
        this.warn(
          `${name} carried hidden notes, which are not published. npm run asset cleans the file itself.`,
        );
      }
    },
  };
};

// Relative asset URLs, so a build works at any path: a project page, a custom domain or a renamed fork.
export default defineConfig({
  base: './',
  // A missing file is a 404, as it is on Pages, not the front page.
  appType: 'mpa',
  plugins: process.env.VITEST
    ? []
    : [useExample(), describePage(), forAgents(), withoutHiddenNotes()],
  build: { target: 'es2022', sourcemap: false },
  test: { include: ['tests/unit/**/*.test.ts'], testTimeout: 30_000 },
});
