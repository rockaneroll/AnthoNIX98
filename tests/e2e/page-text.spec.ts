import { expect, test, type Page } from '@playwright/test';
import { site } from '../support/config/site.config.ts';
import { control, frame } from './helpers.ts';

const text = (page: Page) => page.locator('.page-text');
const [link] = site.links ?? [];

test('the page as it is sent says what the site is, before any script', async ({ request }) => {
  const html = await (await request.get('./')).text();
  const body = html.slice(html.indexOf('<body>'));
  expect(body).toContain(`<h1>${site.name}</h1>`);
  expect(body).toContain(site.description);
  // What looks like markup in a text is a text.
  expect(body).toContain('Made of &lt;b&gt;tests&lt;/b&gt; &amp; nothing else.');
  for (const { title } of site.assistant.facts.filter(({ found }) => !found))
    expect(body).toContain(`<h3>${title}</h3>`);
});

test('behind the start-up screen it is there for no key and no reader, and then it is gone', async ({
  page,
}) => {
  await page.goto('./');
  await expect(page.getByRole('button', { name: 'Wake' })).toBeVisible();
  await expect(text(page)).toHaveAttribute('inert');
  await page.getByRole('button', { name: 'Wake' }).click();
  await expect(frame(page, 'about')).toBeVisible();
  await expect(text(page)).toHaveCount(0);
});

test('while the script is on its way nothing flashes by, and when it never comes the text shows', async ({
  page,
}) => {
  await page.route('**/*.js', (route) => route.abort());
  await page.goto('./');
  await expect(text(page)).toBeHidden();
  await expect(text(page)).toBeVisible({ timeout: 10_000 });
  await expect(text(page)).toContainText('It has a second paragraph.');
});

test('the About window says the same, with its links', async ({ page }) => {
  await page.goto('./?wake');
  const about = frame(page, 'about');
  for (const paragraph of site.about ?? []) await expect(about).toContainText(paragraph);
  const shown = about.getByRole('link', { name: link?.label });
  await expect(shown).toHaveAttribute('href', link?.url ?? '');
  await control(about, 'Maximise').click();
  await expect(shown).toBeInViewport();
});

test.describe('without scripts', () => {
  test.use({ javaScriptEnabled: false });

  test('a visitor can read all of it, to the end', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(site.name);
    await expect(text(page)).toContainText('The desktop needs JavaScript.');
    await expect(page.getByRole('link', { name: link?.label })).toHaveAttribute(
      'href',
      link?.url ?? '',
    );
    const last = text(page).locator(':scope > *').last();
    await last.scrollIntoViewIfNeeded();
    await expect(last).toBeInViewport();
  });
});
