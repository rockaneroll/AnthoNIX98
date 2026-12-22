/** "ready" is silent and waits for Play. "loading" was told to play and has no sound yet. */
export type PlayerState = 'ready' | 'loading' | 'playing' | 'paused' | 'ended';

/** What a player says of the song it was given last. It says only what it knows, and never what it guesses. */
export interface PlayerNews {
  readonly state?: PlayerState;
  /** Seconds played. */
  readonly time?: number;
  /** Seconds in the whole song. */
  readonly length?: number;
  /** 0 to 100. */
  readonly volume?: number;
  readonly muted?: boolean;
  /** The song cannot play, and why in a few words, such as "the file is missing". Empty when nobody knows. */
  readonly error?: string;
}

/** Plays the songs of one source, one at a time. */
export interface Player {
  /** Has this song ready from its beginning, silent. */
  load(song: string): void;
  /** Called in the press of Play itself: a browser starts no sound that nobody pressed for. */
  play(): void;
  pause(): void;
  /** Seconds from the beginning. */
  seek(seconds: number): void;
  /** 0 to 100. */
  volume(percent: number): void;
  mute(on: boolean): void;
  /** Silent for good: the window closes, or the tape goes on with a song of another source. */
  close(): void;
}

/** Where songs come from. It runs in the visitor's browser, so there is no field for a key. */
export interface MusicSource {
  /** What a song on the tape names it by. Info shows it. */
  readonly name: string;
  /** Makes a player that tells `hear` about its song each time something changes. */
  open(hear: (news: PlayerNews) => void): Player;
}
