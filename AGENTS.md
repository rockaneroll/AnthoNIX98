# Working on AnthoNIX98

A 1998-style desktop that runs in the browser, with a configurable assistant. This file is the only source of rules for the repository; files for individual tools just point here.

## Commands

| Command          | What it does                                                                                       |
| ---------------- | -------------------------------------------------------------------------------------------------- |
| `npm ci`         | Install                                                                                            |
| `npm run dev`    | Local server                                                                                       |
| `npm run check`  | Types, lint, styles, unit tests, build, scans and browser tests. CI runs the same command.         |
| `npm run format` | Format                                                                                             |
| `npm run hooks`  | Scan before every push. This one needs [gitleaks](https://github.com/gitleaks/gitleaks) installed. |

## Layout

| Path                      | Holds                                                      |
| ------------------------- | ---------------------------------------------------------- |
| `site.config.ts`          | Name, texts, theme, wallpaper, the assistant and its facts |
| `windows.config.ts`       | The list of windows                                        |
| `story.config.ts`         | The start-up text, the example story and its files         |
| `ai.config.ts`            | Answer sources beyond the facts. None here.                |
| `music.config.ts`         | Places songs come from beyond `public/music/`. None here.  |
| `public/music/`           | The songs on the tape                                      |
| `windows/`                | Windows a copy writes itself. Empty here.                  |
| `src/public.ts`           | The stable interface                                       |
| `src/`                    | The static site. Internal, apart from `src/public.ts`.     |
| `scripts/`                | Checks, run directly by Node                               |
| `tests/unit`, `tests/e2e` | Vitest and Playwright                                      |
| `assets.json`             | Origin, licence and SHA-256 of every media file            |

## Stable and internal

- **Stable:** what `src/public.ts` exports, the settings in the five configuration files, the classes `prose`, `row`, `button`, `field`, `group`, `choice` and `well`, the variable names in `src/styles/tokens.css`, and what the build writes to `llms.txt`. Change these only by adding to them. Anything else needs a word in the pull request about what a copy has to do.
- **Internal:** everything else. Move it freely.
- Keep the core small. A new window, look or persona goes through configuration and `defineWindow`. When that is not enough, widen `src/public.ts` by the least that helps, with a test and a line in `docs/windows.md`.
- Configuration files and `windows/` import from `src/public.ts` only. The linter checks it.
- No configuration has a field for a key or a prompt: all of it reaches every visitor. A key belongs on a server of your own.

## Adding a window

[docs/windows.md](docs/windows.md) has the interface and a whole example. A window that comes with the desktop lives in `src/apps/` and is listed in `builtIn`; it uses `load`, so its code is fetched when it is opened.

Window order and position live in `src/shell/windows.ts`, which never touches the page. Icons are 16 by 16 letter grids in `src/icons/pixel.ts`. Shared controls are in `src/styles/controls.css`, and the Control Sampler window shows them all.

The browser tests run on the example site in `tests/support/config`, so they hold whatever a copy changes. `site.published.spec.ts` opens every window of the real one.

They run in Chromium, in the engine of Safari and in Firefox, each at the size of a computer, and in the first two at the size of a phone. While you work, one is enough: `npx playwright test --project=desktop`. Where the browsers differ, `tab` in `tests/e2e/helpers.ts` moves the keyboard on in all of them, and a test where a finger moves over the screen belongs in `fingers.mobile.spec.ts`, which only Chromium can run.

## Modules

The site is one build with clear inner borders. Each folder in `src/` has one job:

| Folder                                 | Job                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------- |
| `src/shell/`                           | The desktop: windows, taskbar, Start menu, icons, wallpaper                     |
| `src/apps/`                            | The windows that come with it, each loaded when first opened                    |
| `src/ai/`                              | The AI layer: facts, conversation and answer sources. Knows nothing of the page |
| `src/archive/`                         | Reading and drawing what the weekly job found                                   |
| `src/music/`                           | The music layer: tape, deck and players. Knows nothing of the window            |
| `src/terminal/`                        | The terminal's commands, which never touch the page                             |
| `src/session/`                         | Start-up and shut-down                                                          |
| `src/ui/`, `src/icons/`, `src/styles/` | Shared elements, pixel icons and styles                                         |

## The AI layer

- Everything else uses `src/ai/` through `src/ai/index.ts` only, also with `import()`. Inside, it imports only its own files, `site.config.ts`, `ai.config.ts` and the archive's types, loads nothing while it runs, and never touches the page, the network or storage. Lint checks all of it; it is a border for honest work, not a sandbox.
- It answers from the conversation and the facts in `site.config.ts`, with no network. The answer sources in `ai.config.ts` are asked first, in order. A failure falls back to the facts, and the page names the source.
- A question about a repository the weekly job found, or about the conversation itself, never goes to a source.
- The build writes `llms.txt` from the facts, with `scripts/lib/llms.ts`, for AI agents to read. `scripts/lib/page-text.ts` puts them into the page as well, with `about` and `links`, for whoever runs no scripts; the desktop takes that text away when it opens.

## The music layer

- Everything else uses `src/music/` through `src/music/index.ts` only, also with `import()`. Inside, it imports only its own files, `site.config.ts` and `music.config.ts`, and never touches the page. Lint checks it. The one exception is `src/public.ts`, which hands `audioPlayer` to configuration files.
- `deck.ts` is the state of the deck and does nothing by itself. `engine.ts` plays the tape with one player at a time. `audio.ts` is the browser's own player. The window is in `src/apps/music/` and shows only what the player reports.
- Nothing is fetched before Play, and `play()` is called in the press itself: a browser starts no sound that nobody pressed for.
- The browser tests decide what the player says with the stand-in in `tests/support/player.ts`. `music-files.spec.ts` plays real files.
- The tune comes from `npm run tune`, which needs `lame`. The checks do not run it.

## Make this desktop somebody's own

When somebody asks you to make their copy theirs, this is all of it, and no code changes.

1. **Ask for what only they know:** the name, who or what the desktop is about, the facts the assistant may tell, and whether they have a picture, songs or a story to put in. Everything becomes public. Invent nothing about a real person, and name what is still missing.
2. **Leave these out, also when they are handed to you, and say so:** keys and prompts, for which [docs/assistant.md](docs/assistant.md) shows the way through a server of their own; songs, pictures and logos of other people; and private details that they did not ask to publish, such as a home address in a file. If a key was sent to you in a chat or a file, tell them to replace it.
3. **`site.config.ts`** holds the name, the texts, the colours, the wallpaper, the tape and the assistant: [docs/settings.md](docs/settings.md). `about` and `links` are about this template: write them anew, or take them out. Write the whole assistant anew: its facts, names, greeting and suggestions are about an invented person and this desktop. An e-mail address or a phone number they want to be reached at can stand in this file, in `story.config.ts`, in `windows/` and in `README.md`; the scan refuses it anywhere else.
4. **`story.config.ts`** holds the start-up text and the story. Write theirs. For a desktop without a story, take `builtIn.story` out of `windows.config.ts` and the fact about it out of the assistant, leave `label`, `title`, `paragraphs` and `files` empty here, and write `boot` anew, because it speaks of the story too.
5. **A picture for the wallpaper** goes in `public/` and into `wallpaper` in `site.config.ts`. Then `npm run asset -- public/sea.jpg "<where it came from>" "<licence>"`, which also takes out hidden notes, such as where a photo was taken.
6. **Songs:** [Put your own music in](#put-your-own-music-in). **A window of their own:** [docs/windows.md](docs/windows.md).
7. **What still speaks of the original:** `git grep -niE 'anthon|rockaneroll' -- ':!tests' ':!assets.json'` finds it. Write `README.md` anew for their site, with their badge and links. Point the link in `.github/ISSUE_TEMPLATE/config.yml` at their repository. `docs/windows-98-website.md` is a guide to this template and may stay or go. Leave `LICENSE` as it is, because the licence asks for it, and in `NOTICE.md` say what is theirs and keep the rest. The title of this file and the name in `package.json` may stay, and the path `/AnthoNIX98/` there and in `playwright.config.ts` is only used on your own computer.
8. **Pictures:** `npm run pictures` takes the ones in `docs/screenshots/` again, with a `window-<id>.png` for each window they added, and the one for shared links. It needs `npx playwright install chromium` once. Look at them, and give each its new description in `README.md`.
9. **Check:** `npm run format`, then `npm run check`. A test for a window of theirs goes in `tests/e2e/<name>.published.spec.ts`, which runs against their own site; the other tests use an example. Then `npm run dev`, and look at every window that you changed, at the width of a phone too.
10. **Tell them what only they can do,** on GitHub: **Settings → Pages → Source → GitHub Actions**, and in a fork turn the workflows on in the **Actions** tab. For private reports of security problems, turn on **Private vulnerability reporting** in the security settings. Every commit shows its author's e-mail address, unless they use the [noreply address](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address) that GitHub gives them.

## Put your own music in

When somebody asks you to put their music in, this is all of it, and no code changes.

1. **Ask what may go in.** Every file is public: anyone can play and download it. Allowed is music they made themselves, and music whose licence lets them share it. Not allowed is a song that was bought, streamed, ripped or downloaded from a video site, a well-known song, or a recording of somebody else's song without permission. When you cannot tell, leave it out and say so.
2. **Copy the files to `public/music/`.** Use plain lower-case names. MP3 plays in every browser; a few megabytes for each song is plenty. This converts a file: `ffmpeg -i in.wav -vn -codec:a libmp3lame -q:a 4 public/music/low-water.mp3`. It keeps the notes in the file, so that step 4 can say whom they name. Without `ffmpeg` on the computer, ask before you install it.
3. **Name them in `site.config.ts`** under `music.tracks`, in the order they play: `{ title, artist, file, credit }`. `credit` is optional and shows under Info; put the licence and the author there when the licence asks for it, as Creative Commons licences do.
4. **List each file:** `npm run asset -- public/music/low-water.mp3 "<where it came from>" "<licence>"`. It also takes out the notes and pictures that recordings can carry, some of them private, and says whom they named. If that is not the person you work for, ask before you go on.
5. **Take out what is no longer true.** To drop the tune that was there, delete its file and its track, and keep its line in `assets.json`, because history is scanned as well. Then read every line this finds and change what is not true any more: `git grep -inE 'left.in.the.drive|the tune|original tune|with a tune|one song|the song' -- '*.md' '*.config.ts'`. The assistant has a fact about it, the story mentions it, and `README.md` describes it. `npm run pictures` takes the pictures of the desktop again, which show its name.
6. **Check:** `npm run format`, `npm run check`, then `npm run dev`, open the music window and press Play. If you cannot hear it yourself, say so and ask them to listen.

Songs kept somewhere else, or a service with a player of its own, need a source in `music.config.ts`: see [docs/music.md](docs/music.md). No key goes in there.

## The weekly job

- `scripts/crawl.ts` reads public repositories, `src/archive/digest.ts` finds terms and links, and the Archive window shows the result. The same input always gives the same output.
- The result is published with the site as `archive.json` and read back from there the next time. `scripts/published.ts` does that, and stops the run when it cannot reach what is online. The archive is never committed: the file in `public/` is an empty one.
- `publish.yml` holds the steps for both `pages.yml` and `weekly.yml`. Each job names its own permissions, and none can write to the repository.

## Code

- TypeScript and plain DOM and CSS, with no runtime dependencies.
- One job per module, 300 lines at most.
- Names in code are plain (`runCrawl`). Names from the story belong in interface text and story data.
- Build elements and set `textContent`. `innerHTML` is refused by lint.
- Colours, spacing and type sizes come from `src/styles/tokens.css`. `npm run styles` refuses undefined and unused variables.
- Links to the site's own files are relative, because the site can be served from any path.

## Never commit

- Keys, tokens or a real assistant prompt. They belong on a server of your own, never in this repository.
- Contact details, home folder paths or anyone's private information, also inside a photo or a recording. A copy may publish its owner's own contact details where the section above says.
- Media without an entry in `assets.json`: what it is, where it came from and its licence. When a file is replaced, keep its old entry too, because history is scanned as well.

## Changes

- Work on a branch and open a pull request. `main` takes squash merges only, with `check` green. In a copy its owner decides how you hand in your work; every push to `main` publishes the site.
- A change in behaviour comes with a test that fails without it. After adding tests, `npm run check` stops at their number, last of all: `npm run test:count -- --write` saves the new one. Existing tests are not weakened to pass. When a feature is removed, name it and its tests under `removed` in `tests/count.json`.
- Anything the assistant says about a real person comes from its fact list. The story is fiction and is labelled so.
