/** Everything the status bar of the music window says. */
export type Said =
  | {
      readonly kind:
        | 'ready'
        | 'empty'
        | 'paused'
        | 'stopped'
        | 'ended'
        | 'not-started'
        | 'no-answer'
        | 'sound-off';
    }
  | { readonly kind: 'loading' | 'playing'; readonly index: number }
  | { readonly kind: 'refused'; readonly index: number; readonly reason: string };

interface Song {
  readonly title: string;
  readonly artist: string;
}

const FIXED = {
  ready: 'Ready',
  empty: 'No songs here yet.',
  paused: 'Paused',
  stopped: 'Stopped',
  ended: 'The tape has ended.',
  'not-started': 'Not started yet. Press Play again.',
  'no-answer': 'No answer from the player.',
  'sound-off': 'The sound is off. Uncheck Mute to turn it on.',
} as const;

export function sentence(said: Said, songs: readonly Song[]): string {
  if (!('index' in said)) return FIXED[said.kind];
  const song = songs[said.index] ?? { title: '', artist: '' };
  // The reason before the title, so that a long title is what two lines leave out, never why.
  if (said.kind === 'refused')
    return `Cannot play here${said.reason && ` (${said.reason})`}: “${song.title}”`;
  if (said.kind === 'loading') return `Loading ${song.title}…`;
  return `Playing: ${song.title}, ${song.artist}`;
}
