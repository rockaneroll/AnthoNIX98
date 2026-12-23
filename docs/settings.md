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

| Setting                                | What it does                                                                                                                |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `name`                                 | The name on the start-up screen and in the Start menu                                                                       |
| `title`, `description`                 | The browser tab, search results and shared links                                                                            |
| `icon`                                 | The picture on the Start button: the name of a built-in icon, or your own drawing                                           |
| `theme`                                | Colours to change, such as `{ desktop: '#3a6ea5' }`                                                                         |
| `wallpaper`                            | A plain colour, a pattern drawn in letters, or a picture in `public/`                                                       |
| `startUp`, `chime`                     | Turn the start-up screen and the sound on or off                                                                            |
| `crawl`                                | Public repositories the weekly job reads. It keeps their name, description, language and last change. Empty means this one. |
| `music`                                | The title of the music window, and its songs: title, artist, the file in `public/music/` and a credit if one is due         |
| `assistant.title`, `names`, `greeting` | Who the assistant speaks about                                                                                              |
| `assistant.facts`                      | What it may say. The first fact is about the person in general.                                                             |
| `assistant.suggestions`                | The questions offered as buttons                                                                                            |

These files are public and reach every visitor. Keys and prompts have no place in any of them, and the checks refuse a setting made for one. The Anthony in the example has an invented life, and the story is invented too.

A picture or sound that you add has to be listed with its origin, or the checks refuse it:

```bash
npm run asset -- public/sea.png "My own photo" "All rights reserved"
```

## Questions

**The weekly job has stopped?** GitHub turns schedules off after 60 days without activity in a repository, and a fork starts with them off. Open **Actions → weekly**, enable it, and press **Run workflow**.

**Can it speak my language?** Everything in the configuration files can, and so can the assistant. The desktop's own labels, such as Start and Close, are in English.
