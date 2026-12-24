import type { AssistantConfig } from './ai/index.ts';
import type { Icon } from './icons/pixel.ts';
import type { MusicConfig } from './music/index.ts';
import type { Theme } from './shell/theme.ts';
import type { Wallpaper } from './shell/wallpaper.ts';

export interface Link {
  readonly label: string;
  /** A full address, or one inside the site. */
  readonly url: string;
}

export interface SiteConfig {
  /** On the start-up screen and in the Start menu. */
  readonly name: string;
  /** In the browser tab, search results and shared links. */
  readonly title: string;
  readonly description: string;
  /** More about the site, in paragraphs. It is in the About window, and in the page for whoever runs no scripts. */
  readonly about?: readonly string[];
  /** Links under it, such as to your code or your other pages. */
  readonly links?: readonly Link[];
  /** On the Start button. */
  readonly icon: Icon;
  /** Colours to change. Those left out stay as they are. */
  readonly theme: Theme;
  readonly wallpaper: Wallpaper;
  /** Show the start-up screen. Without it the desktop opens straight away. */
  readonly startUp: boolean;
  /** A short chime when the desktop wakes. */
  readonly chime: boolean;
  /** Public repositories the weekly job reads, as owner/repository. With none named, it reads this one. */
  readonly crawl: readonly string[];
  /** The songs in the music window: files in public/music/, or songs of a source in music.config.ts. */
  readonly music: MusicConfig;
  readonly assistant: AssistantConfig;
}

export interface StoryConfig {
  /** Typing it at start-up is greeted with `recognised`. Any other word works too. */
  readonly wakeWord: string;
  readonly recognised: string;
  /** Lines of the start-up screen. The narrowest phone fits 37 characters. */
  readonly boot: readonly string[];
  /** Says that the story is made up. Shown with it everywhere. */
  readonly label: string;
  readonly title: string;
  readonly paragraphs: readonly string[];
  /** Files in the STORY folder of the terminal, named like NIGHT.LOG. */
  readonly files: Readonly<Record<string, string>>;
}
