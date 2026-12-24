import { el } from '../../ui/element.ts';
import { setText } from '../../ui/update.ts';
import { CALLS } from './rules.ts';
import { BALLS, type Game } from './state.ts';

const BEST = 'anthonix98.pinball.best';

/** The best score on this computer. It never leaves the browser, and one that keeps nothing starts at 0 each time. */
export const best = {
  read(): number {
    try {
      const kept = Number(localStorage.getItem(BEST));
      return Number.isSafeInteger(kept) && kept > 0 ? kept : 0;
    } catch {
      return 0;
    }
  },
  keep(score: number): void {
    try {
      localStorage.setItem(BEST, String(score));
    } catch {
      // A browser that keeps nothing still shows the score of this visit.
    }
  },
};

/** What just happened, or else what the night asks for now: who calls, and what to do. */
function words({ night, phase, turn }: Game): readonly [asks: string, does: string] {
  if (phase === 'off')
    return ['', turn ? 'The night is over.' : 'Four people call tonight. Answer them all by six.'];
  if (night.said) return ['', night.said];
  const call = night.call === undefined ? undefined : CALLS[night.call];
  return call
    ? [`${call.time} “${call.asks}” `, `${call.task}.`]
    : ['', 'The light is on: shoot for the lighthouse to take the next call.'];
}

/** The note on the table while it waits for the player. */
export function notice({ phase, turn, pull }: Game, paused: boolean, touch: boolean): string {
  if (paused) return touch ? 'Paused. Tap to go on.' : 'Paused. Press P or the table to go on.';
  if (phase === 'off')
    return touch
      ? 'Tap to start. Then the left half of the table is the left flipper, and the right half the right one.'
      : 'Press Enter or the table to start.';
  if (phase !== 'ready' || turn > 1 || pull) return '';
  return `Hold ${touch ? 'the table' : 'Space'} to draw the spring, and let go.`;
}

/** The score beside the table, and the line that says what to do. */
export function createPanel(buttons: readonly HTMLElement[]) {
  const figure = (name: string, long = false) => {
    const value = el('dd', { class: long ? 'pinball__score' : '' });
    return { value, row: el('div', {}, el('dt', {}, name), value) };
  };
  const score = figure('Score', true);
  const ball = figure('Ball');
  const tide = figure('Tide');
  const top = figure('Best');
  const asks = el('span', { class: 'pinball__asks' });
  const does = el('span');
  const call = el('p', { role: 'status' }, asks, does);
  // Apart from the words, so that a screen reader does not read them again with every hit.
  const left = el('p', { class: 'pinball__left' });
  const element = el(
    'div',
    { class: 'pinball__panel' },
    el('dl', { class: 'pinball__figures' }, score.row, ball.row, tide.row, top.row),
    el('div', { class: 'pinball__call' }, call, left),
    el('div', { class: 'row pinball__buttons' }, ...buttons),
    el(
      'p',
      { class: 'pinball__keys for-mouse' },
      'Space: hold for the spring. Z and /, or ← and →: flippers. X and . push the table. P: pause.',
    ),
  );
  const show = (value: number) => value.toLocaleString('en-US');
  return {
    element,
    render(game: Game, record: number) {
      setText(score.value, show(game.night.score));
      setText(ball.value, game.turn ? `${Math.min(game.turn, BALLS)} of ${BALLS}` : `${BALLS}`);
      setText(tide.value, `×${game.night.tide}`);
      setText(top.value, show(record));
      const [who, what] = words(game);
      setText(asks, who);
      setText(does, what);
      const { call: asked, left: more } = game.night;
      setText(left, game.phase === 'off' || asked === undefined ? '' : `${more} to go`);
    },
  };
}
