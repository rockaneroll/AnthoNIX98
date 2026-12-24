# AnthoNIX98

A Windows 98 desktop for the web: grey windows over a teal desktop, a taskbar
and a Start menu, and an assistant that answers questions about you from facts
that you write. Use it as your own website or portfolio. TypeScript and plain
CSS, with no runtime dependencies. Made to be forked, and to be read and changed
by AI agents.

[![check](https://github.com/rockaneroll/AnthoNIX98/actions/workflows/check.yml/badge.svg)](https://github.com/rockaneroll/AnthoNIX98/actions/workflows/check.yml)

**[Open the live desktop](https://rockaneroll.github.io/AnthoNIX98/)**

![AnthoNIX98, a Windows 98 desktop for the web, with its name in a README.TXT window over the music player, beside the assistant](public/social-preview.png)

## What is in it

- **Windows** that move, size, minimise and maximise, with a mouse or a finger.
- **A desktop of its time.** Icons that snap to a grid, a selection box, a
  right-click menu, a taskbar and a Start menu.
- **A start-up screen** with a BIOS text, a chime and a wake word (any word
  works, and so does none), and a shut-down where the picture collapses to a
  line.
- **AskAnthony**, an assistant that answers from the facts you write and names
  the one it used. When it does not know, it says so rather than guess. It needs
  no server and no model.
- **Music**, a CD player laid out as in 1998, with a green readout. Its window
  is called Night Tape here. It comes with one song, made for it in code, and
  plays the MP3 files that you add.
- **A terminal** with `DIR`, `TREE`, `CD`, `TYPE`, `START`, `ASK` and more, a
  history, and Tab to finish a word.
- **A calculator** for the four operations with decimals, worked from left to
  right as in 1998, by mouse, finger or keyboard.
- **An archive** that a weekly job on GitHub fills with the public repositories
  you name, and what connects them, found by counting words. It says when the
  job last ran, and the assistant can tell visitors about each repository.
- **A story**, a little fiction about the desktop, which you can change or leave
  out.
- **Your content as data.** Your name, your facts, your songs and your colours
  are in one file. It comes with an invented Anthony, and says so.
- **Ready for AI agents.** `AGENTS.md` for the code, and `llms.txt` for the
  facts.
- **For every reader.** The keyboard reaches every window, icon and menu, a
  screen reader is told what each one is, and it all works with less motion and
  with the reader's own colours.

| The start-up screen                                                              | AskAnthony                                                                                                                                                                                                                                                            |
| -------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![The start-up text and the wake word](docs/screenshots/startup.png)             | ![AskAnthony answering a question about a project](docs/screenshots/ask.png)                                                                                                                                                                                          |
| **Music**                                                                        | **The terminal**                                                                                                                                                                                                                                                      |
| ![The music player with the song that it comes with](docs/screenshots/music.png) | ![The terminal drawing the drive as a tree](docs/screenshots/terminal.png)                                                                                                                                                                                            |
| **The calculator**                                                               | **On a phone**                                                                                                                                                                                                                                                        |
| ![The calculator after a multiplication](docs/screenshots/calculator.png)        | <img src="docs/screenshots/phone.png" alt="The music player on a phone" width="140"> <img src="docs/screenshots/phone-ask.png" alt="AskAnthony on a phone" width="140"> <img src="docs/screenshots/phone-calculator.png" alt="The calculator on a phone" width="140"> |

AskAnthony can also ask a language model, through a server of your own that
keeps the key. This repository has no such server:
[docs/assistant.md](docs/assistant.md) shows how to connect yours. Without one,
every answer comes from your facts, as it does here.

## How it compares

| Project                                                          | What it is                                                     | Licence            | Take it when                                                 |
| ---------------------------------------------------------------- | -------------------------------------------------------------- | ------------------ | ------------------------------------------------------------ |
| **AnthoNIX98**                                                   | A desktop to make your own from one file, with an assistant    | MIT                | You want a whole website of your own, with checks and guides |
| [98](https://github.com/1j01/98)                                 | A remake of the whole system, with Paint, Solitaire and more   | "Not yet licensed" | You want to visit Windows 98                                 |
| [98.css](https://github.com/jdan/98.css)                         | A style sheet for buttons, windows and fields, with no scripts | MIT                | You want the look on a page of your own                      |
| [WIN98-template](https://github.com/pollygon-dev/WIN98-template) | A desktop in one HTML, one CSS and one JavaScript file         | Unlicense          | You want few files to edit by hand                           |

What is said of the others is from their pages in December 2026. Before this one
is published, it passes more than 270 unit tests and 750 browser tests, in the
engines of Chrome, Safari and Firefox. It starts with less than 30 KB of code
and styles, compressed.

To build one from nothing, or to see how the look is made, read
[How to make a Windows 98 style website](docs/windows-98-website.md).

## Make it yours

Do it by hand, or open your copy in your AI agent and say "make this desktop
mine". The steps for it are in [AGENTS.md](AGENTS.md).

1. Press **Use this template**, or fork this repository. Make the copy public: a
   free account can publish only a public one.
2. In [`site.config.ts`](site.config.ts), change the name, the text and the
   links about the site, and the facts the assistant may use. You can do it on
   GitHub, and the name alone is enough to start. The colours, the wallpaper and
   the songs are there too, and the start-up text and the story are in
   [`story.config.ts`](story.config.ts): see [docs/settings.md](docs/settings.md).
3. For your own music, put MP3 files that you made, or that you may publish, in
   `public/music/`, name them in `site.config.ts`, and list each with
   `npm run asset`: see [docs/music.md](docs/music.md). List a photo the same
   way. The command also takes out hidden notes, such as where a photo was taken.
4. In your repository, open **Settings → Pages** and choose **GitHub Actions**
   as the source. A fork also needs its workflows turned on, in the **Actions**
   tab. Then open **Actions → pages** and press **Run workflow**. A few minutes
   later your desktop is at `https://<you>.github.io/<repository>/`, and links
   to it show a picture of it. From then on, every push to `main` publishes the
   site.
5. At the top of this README, put your own name, and point the badge and the
   link at your own repository and site. Do the same with the link in
   `.github/ISSUE_TEMPLATE/config.yml`, or security reports about your site go to
   this one. The pictures here show this desktop:
   after `npm ci` and `npx playwright install chromium`, `npm run pictures`
   takes them again from yours.

A new window is one short file in `windows/` and one more entry in
`windows.config.ts`: see [docs/windows.md](docs/windows.md).

The configuration files are public and reach every visitor, so keys and prompts
have no place in them. The checks look for the common kinds of key, but a key
that you have pushed is public already.

## Use it

| To               | With a mouse                                               | With keys                                        | On a phone                               |
| ---------------- | ---------------------------------------------------------- | ------------------------------------------------ | ---------------------------------------- |
| Start            | Press Wake                                                 | Any key shows the rest of the text; Enter starts | Tap Wake                                 |
| Select icons     | Click one; Ctrl, ⌘ or Shift and click for more; drag a box | Arrow keys; Ctrl or ⌘ and A for all              |                                          |
| Open             | Double-click an icon                                       | Enter                                            | Tap an icon                              |
| Move a window    | Drag the title bar                                         |                                                  | Drag the title bar                       |
| Size a window    | Drag the bottom right corner                               |                                                  | Drag the corner                          |
| Fill the desktop | Double-click the title bar, or press Maximise              | Tab to Maximise, then Enter                      | Tap the title bar twice, or tap Maximise |
| Ask a question   | Type it in AskAnthony, or click one it offers              | Type it, then Enter                              | Type it, or tap one it offers            |
| Close            | The button with the cross                                  | Tab to Close, then Enter                         | The button with the cross                |

To skip the start-up screen, end a link with `?wake`. To drop it for everyone,
set `startUp` to `false` in `site.config.ts`.

## For AI agents

- **To work on the code**, read [AGENTS.md](AGENTS.md): the commands, where
  everything is, the rules, and how to make a copy somebody's own.
- **To read the site**, fetch the page itself: what the site is about and the
  facts the assistant answers from are in its HTML, with no script to run.
  `llms.txt` has the facts as plain text, and `archive.json` what the weekly job
  found.

## Run it

You need [Node.js](https://nodejs.org) 22.18 or later.

```bash
git clone https://github.com/rockaneroll/AnthoNIX98.git
cd AnthoNIX98
npm ci
npm run dev
```

Then open the address it prints. `npm run format` lays the code out, and
`npm run check` runs the checks that CI runs. Its scan for keys is more thorough
with [gitleaks](https://github.com/gitleaks/gitleaks) installed. Bugs, ideas and
pull requests are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).

## How it is put together

| Folder          | What is in it                                                |
| --------------- | ------------------------------------------------------------ |
| `*.config.ts`   | Everything that makes a copy yours                           |
| `windows/`      | The windows you add. You make this folder                    |
| `public/music/` | The songs                                                    |
| `src/`          | The desktop itself, with a layer each for answers and music  |
| `scripts/`      | The checks, the weekly job, and the code that makes the song |
| `docs/`         | The settings, windows, assistant and music, and the pictures |

## Licence

The code, the song, and the example wallpaper, icons and story are under the
[MIT licence](LICENSE). The names AnthoNIX and AnthoNIX98, the logo, and the
original AnthoNIX wallpaper and story, which are not used here, are not: see
[NOTICE.md](NOTICE.md). Not affiliated with Microsoft.
