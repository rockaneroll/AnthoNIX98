import type { AssistantConfig, SiteConfig } from './src/public.ts';

/**
 * Everything you change to make the site your own. All of it is sent to every visitor, so nothing here is secret: no
 * keys, no prompt for a model, and no private facts. Windows are in windows.config.ts, the story in story.config.ts.
 *
 * The Anthony below is an example. Only the name is borrowed from the project; the work and the tools are invented.
 */
const assistant: AssistantConfig = {
  title: 'AskAnthony',
  names: ['Anthony'],
  greeting:
    'Ask about Anthony, the example character: the work, the tools, or how this desktop was made.',
  suggestions: ['What does Anthony do?', 'Tell me about Tidebook', 'Is the story true?'],
  unknown: 'That is not in my files, so I would be guessing. Try one of these instead.',
  facts: [
    {
      title: 'Anthony, the example',
      keywords: [
        'example',
        'real',
        'person',
        'invented',
        'job',
        'work',
        'background',
        'bio',
        'experience',
        'life',
      ],
      text: 'Anthony makes maps and small web tools for harbours. This Anthony is an example character with an invented life, here to show what the assistant can do until you put in your own facts.',
    },
    {
      title: 'Tidebook',
      keywords: ['tide', 'table', 'harbour', 'project', 'app', 'built'],
      text: 'Tidebook is a tide table that works with no connection.\n- It prints on one page\n- It fits forty harbours in 90 KB\n- Anthony built it in six weeks, after a crew lost signal in fog',
    },
    {
      title: 'Lantern',
      keywords: ['lighthouse', 'light', 'map', 'sailor', 'project', 'built'],
      text: 'Lantern is a map of working lighthouses. Each one flashes on the page with its real rhythm, so sailors can learn them at home.',
    },
    {
      title: 'Skills',
      keywords: ['good', 'stack', 'technology', 'language', 'tools', 'cartography', 'typescript'],
      text: 'Cartography, TypeScript, and drawing things so they can be read in bad weather.',
    },
    {
      title: 'Contact',
      keywords: [
        'email',
        'address',
        'reach',
        'touch',
        'hire',
        'message',
        'phone',
        'number',
        'talk',
        'write',
      ],
      text: 'This Anthony is invented, so there is nobody to write to. Your own address goes here.',
    },
    {
      title: 'This desktop',
      keywords: [
        'site',
        'website',
        'page',
        'made',
        'code',
        'fork',
        'copy',
        'source',
        'runs',
        'built',
        'dependencies',
      ],
      text: 'The desktop is TypeScript with no runtime dependencies. Its icons and wallpaper are drawn in code. Copy it, change site.config.ts, and it is yours.',
      window: 'about',
    },
    {
      title: 'The tape',
      keywords: ['music', 'song', 'songs', 'tape', 'playlist', 'listen', 'radio'],
      text: 'Left in the Drive, the tune on the tape in the story. It was written for this desktop and is made in code, and it plays right here.',
      window: 'music',
    },
    {
      title: 'The story',
      keywords: ['true', 'real', 'fiction', 'night', 'shift', 'office'],
      text: 'The story is fiction. There was no such office, and nothing in it happened to anyone.',
      window: 'story',
    },
  ],
};

const name = 'AnthoNIX98';

export const site: SiteConfig = {
  name,
  title: `${name}: a Windows 98 desktop and website template`,
  description:
    'A website template that looks and works like a Windows 98 desktop, with a terminal, a music player and your personal AI assistant that answers from facts you write.',
  /** The About window and the text of the page. Write your own, or leave both out. */
  about: [
    `${name} is open source, for a personal website or a portfolio. Its windows drag and resize with a mouse or a finger, and it has icons, a taskbar, a Start menu, a calculator and an archive of GitHub repositories.`,
    'The assistant runs in the page. It finds the facts that fit a question, with no server and no language model, and says so when it does not know. It can also ask a model, through a server of your own.',
    'To make your own, press Use this template on GitHub, change the name and the facts in one file, and publish it with GitHub Pages. It is TypeScript and plain CSS with no runtime dependencies, under the MIT licence.',
  ],
  links: [
    { label: 'Get the code on GitHub', url: 'https://github.com/rockaneroll/AnthoNIX98' },
    {
      label: 'How to make a Windows 98 style website',
      url: 'https://github.com/rockaneroll/AnthoNIX98/blob/main/docs/windows-98-website.md',
    },
  ],
  icon: 'floppy',
  /** For example { desktop: '#3a6ea5', 'desktop-deep': '#2f5c8c' }. The editor lists every name. */
  theme: {},
  /** Also { kind: 'plain' }, or { kind: 'picture', file: 'sea.png', fit: 'fill' } for a picture in public/. */
  wallpaper: {
    kind: 'tile',
    scale: 3,
    pixels: `
      ...dd...
      ..d..d..
      .d....d.
      d......d
      d......d
      .d....d.
      ..d..d..
      ...dd...`,
  },
  startUp: true,
  chime: true,
  crawl: [],
  /**
   * The tape from the story, with a tune that scripts/tune.ts makes. For your own songs, put files you may publish into
   * public/music/ and name them here. "Put your own music in" in AGENTS.md has the steps.
   */
  music: {
    title: 'Night Tape',
    tracks: [
      {
        title: 'Left in the Drive',
        artist: name,
        file: 'left-in-the-drive.mp3',
        credit: 'Written for this desktop and made in code. MIT licence.',
      },
    ],
  },
  assistant,
};
