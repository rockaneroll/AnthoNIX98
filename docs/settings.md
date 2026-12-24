# Settings

Everything that makes a copy yours is in these files. An update never has a reason to touch them.

| File                                        | Holds                                                                                   |
| ------------------------------------------- | --------------------------------------------------------------------------------------- |
| [`site.config.ts`](../site.config.ts)       | Name, texts, colours, wallpaper, the assistant and its facts                            |
| [`windows.config.ts`](../windows.config.ts) | Which windows there are, and in which order                                             |
| [`story.config.ts`](../story.config.ts)     | The start-up screen and the little fiction in the Story window                          |
| [`ai.config.ts`](../ai.config.ts)           | Answer sources beyond the facts, such as a model behind a server of your own. None here |
| [`music.config.ts`](../music.config.ts)     | Places songs come from beyond the files in `public/music/`. None here                   |

The settings in `site.config.ts`:

| Setting                                | What it does                                                                                                                                                                                                                                                                            |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `name`                                 | The name on the start-up screen and in the Start menu                                                                                                                                                                                                                                   |
| `title`, `description`                 | The browser tab, search results and shared links                                                                                                                                                                                                                                        |
| `about`, `links`                       | Paragraphs and links for the About window. With the description and the facts they also stand in the page itself, for search engines, AI agents and visitors whose browser runs no scripts. Leave both out if you want neither                                                          |
| `icon`                                 | The picture on the Start button: the name of a built-in icon, or your own drawing                                                                                                                                                                                                       |
| `theme`                                | Colours to change, such as `{ desktop: '#3a6ea5', 'desktop-deep': '#244a70' }`. The second is the shadow behind the names of the icons: choose a dark one for a light picture. The names themselves are `on-desktop`, which has to stay light, because the start-up screen uses it too. |
| `wallpaper`                            | A plain colour, a pattern drawn in letters, or a picture in `public/`                                                                                                                                                                                                                   |
| `startUp`, `chime`                     | Turn the start-up screen and the sound on or off                                                                                                                                                                                                                                        |
| `crawl`                                | Public repositories the weekly job reads. It keeps their name, description, language and last change. Empty means this one.                                                                                                                                                             |
| `music`                                | The title of the music window, and its songs: title, artist, the file in `public/music/` and a credit if one is due                                                                                                                                                                     |
| `assistant.title`, `names`, `greeting` | Who the assistant speaks about                                                                                                                                                                                                                                                          |
| `assistant.facts`                      | What it may say. The first fact is about the person in general. A question finds a fact by the words of its title and its `keywords`, so give each the words a visitor would use. A keyword counts when it covers more than half of the words that matter in the question.              |
| `assistant.suggestions`                | The questions offered as buttons                                                                                                                                                                                                                                                        |

These files are public and reach every visitor. Keys and prompts have no place in any of them, and the checks refuse a setting made for one. The person in the example is invented, and so is the story.

An e-mail address or a phone number that you want to be reached at can stand in `site.config.ts`, `story.config.ts`, `windows/` and `README.md`. Anywhere else the checks take it for a slip and refuse it.

In the start-up text a line has 37 characters at most, so that it fits a phone. The files of the story have names as they were in 1998: up to eight capitals or digits, a dot, and up to three more.

A picture or sound that you add has to be listed with its origin, or the checks refuse it:

```bash
npm run asset -- public/sea.jpg "My own photo" "All rights reserved"
```

The same command takes out the hidden notes that photos and recordings can carry, such as where a photo was taken, a name or an address. It does this for JPEG, PNG, WebP, WAV and MP3, and leaves the picture and the sound as they are. Only the second picture goes that some phones put behind a photo for very bright screens. The checks refuse such a file while it has notes, and the build publishes it without them.

Other kinds, such as GIF, HEIC, M4A, video and PDF, cannot be looked through, and neither can a damaged file. The checks and the build name each of them: look yourself what it says about you, or save it as one of the kinds above.

## Questions

**The weekly job has stopped?** GitHub turns schedules off after 60 days without activity in a repository, and a fork starts with them off. Open **Actions → weekly**, enable it, and press **Run workflow**.

**Can it speak my language?** Everything in the configuration files can, and so can the assistant. The desktop's own labels, such as Start and Close, are in English.
