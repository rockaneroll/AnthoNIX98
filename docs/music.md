# Music

## Put your own music in

1. Copy the files to `public/music/`. MP3 plays in every browser.
2. Name them in `site.config.ts`, in the order they play:

   ```js
   music: {
     title: 'My Tape',
     tracks: [
       { title: 'Low Water', artist: 'Tide Tables', file: 'low-water.mp3' },
       { title: 'Fog Horn', artist: 'Signal Hill', file: 'fog-horn.mp3', credit: 'CC BY 4.0' },
     ],
   },
   ```

3. List each one with its origin and licence, as [every picture and sound](settings.md): `npm run asset -- public/music/low-water.mp3 "Written and recorded by me" "All rights reserved"`. The command takes out the notes a recording can carry, and says first whom they name.

Or say to your AI agent: "Put my music in." The steps are written for it in [`AGENTS.md`](../AGENTS.md).

Put in only what you may publish: music you made, or music whose licence lets you share it. Buying or streaming a song does not give you that right, and anyone can download a file from a public repository.

## Who learns what a visitor plays

Only the host of your site, which serves the song like any other file of the page. Nothing is fetched until the visitor presses Play, and no other site is asked. A source you add in `music.config.ts` is another matter: then the place it points at sees the visit.

On a phone the music plays on when the screen locks or another app comes to the front, and the next song follows.

## Songs kept somewhere else

What plays the tape lives in `src/music/`, and the rest of the site reaches it only through `src/music/index.ts`: lint refuses any other way in. It holds the rules of the deck and knows nothing of the window. A song with a `file` comes from `public/music/` and is played by the browser's own player.

To play songs that are kept somewhere else, name a music source in `music.config.ts`:

```ts
import { audioPlayer, type MusicSource } from './src/public.ts';

const shelf: MusicSource = {
  name: 'my shelf',
  open: audioPlayer((song) => `https://music.example.com/${song}.mp3`),
};

export const sources: readonly MusicSource[] = [shelf];
```

A song on the tape then names the source instead of a file: `{ title: 'Low Water', artist: 'Tide Tables', source: 'my shelf', song: 'low-water' }`.

`audioPlayer` is enough for every song that has an address. For a service with a player of its own, write `open(hear)` yourself. It makes the player and gives back `load`, `play`, `pause`, `seek`, `volume`, `mute` and `close`, and it tells `hear` the `state`, `time`, `length`, `volume`, `muted` or `error` each time one of them changes. The window shows what it is told and nothing else, so tell it only what the player really says. The types in `src/music/source.ts` describe each part.

A source runs in the visitor's browser, so it can hold no key. Each source has a player of its own. Some browsers let only the player that was pressed go on by itself, so a song of another source may need its own press of Play.
