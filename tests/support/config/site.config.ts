import type { SiteConfig } from '../../../src/public.ts';
import { example } from '../example.ts';

/** The site the browser tests run on. It differs from the template wherever a copy may differ. */
export const site: SiteConfig = {
  name: 'Test Desk',
  title: 'Test Desk: a desktop for the tests',
  description: 'A desktop that only the tests see.',
  about: ['Made of <b>tests</b> & nothing else.', 'It has a second paragraph.'],
  links: [
    { label: 'The tide tables', url: 'https://tides.example/?a=1&b="2"' },
    { label: 'The facts as text', url: './llms.txt' },
  ],
  icon: {
    pixels: `
      kkkkkkkkkkkkkkkk
      krrrrrrrrrrrrrrk
      krrrrrrrrrrrrrrk
      krrrrrrrrrrrrrrk
      krrrrrrrrrrrrrrk
      krrrrrrrrrrrrrrk
      krrrrrrrrrrrrrrk
      krrrrrrwwrrrrrrk
      krrrrrrwwrrrrrrk
      krrrrrrrrrrrrrrk
      krrrrrrrrrrrrrrk
      krrrrrrrrrrrrrrk
      krrrrrrrrrrrrrrk
      krrrrrrrrrrrrrrk
      krrrrrrrrrrrrrrk
      kkkkkkkkkkkkkkkk`,
  },
  theme: { desktop: '#204060', 'desktop-deep': '#183048' },
  wallpaper: { kind: 'picture', file: 'social-preview.png', fit: 'fill' },
  startUp: true,
  chime: true,
  crawl: [],
  music: {
    title: 'Harbour Radio',
    tracks: [
      { title: 'Harbour <b>Lights</b>', artist: 'The Buoys', file: 'harbour lights.wav' },
      { title: 'Low Water', artist: 'Tide Tables', file: 'low-water.wav' },
      { title: 'Fog Horn', artist: 'Signal Hill', file: 'fog-horn.wav' },
      {
        title: 'The Long Way Round the Breakwater at Low Water',
        artist: 'Kelp Forest Choir',
        source: 'the shelf',
        song: 'breakwater',
      },
    ],
  },
  assistant: example,
};
