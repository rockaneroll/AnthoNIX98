import type { WindowModule } from '../../shell/app.ts';
import { el } from '../../ui/element.ts';
import { setAttribute, setText } from '../../ui/update.ts';
import { press, show, START, type Press } from './sums.ts';

/** The keys in rows of four: what each does, what it says, and its name where that is a sign. */
const KEYS: readonly (readonly [press: Press, label: string, name?: string])[] = [
  ['clear', 'C', 'Clear'],
  ['back', 'Backspace'],
  ['/', '÷', 'Divide'],
  ['7', '7'],
  ['8', '8'],
  ['9', '9'],
  ['*', '×', 'Multiply'],
  ['4', '4'],
  ['5', '5'],
  ['6', '6'],
  ['-', '−', 'Subtract'],
  ['1', '1'],
  ['2', '2'],
  ['3', '3'],
  ['+', '+', 'Add'],
  ['0', '0'],
  ['.', '.', 'Point'],
  ['=', '=', 'Equals'],
];

/** What the keyboard says for the keys above. A number pad has a comma for the point in many countries. */
const TYPED: Readonly<Record<string, Press>> = {
  ...Object.fromEntries('0123456789.+-*/='.split('').map((key) => [key, key as Press])),
  ...{ ',': '.', Enter: '=', Backspace: 'back', Escape: 'clear', Delete: 'clear' },
};

export const mount: WindowModule['mount'] = (body, { signal }) => {
  let sum = START;
  const display = el('output', {
    class: 'well calculator__display',
    'data-focus': true,
    'aria-label': 'Display',
    tabindex: 0,
  });
  const enter = (key: Press) => {
    sum = press(sum, key);
    setText(display, show(sum));
    setAttribute(display, 'data-problem', sum.problem ? '' : false);
  };
  const keys = KEYS.map(([key, label, name = label]) => {
    const button = el(
      'button',
      { type: 'button', class: 'button calculator__key', 'data-key': key, 'aria-label': name },
      label,
    );
    button.addEventListener('click', () => enter(key));
    // A press with the mouse takes the keyboard to the display, where Enter means "=".
    button.addEventListener('mousedown', (event) => {
      event.preventDefault();
      display.focus({ preventScroll: true });
    });
    return button;
  });

  body.append(el('div', { class: 'calculator' }, display, ...keys));
  enter('clear');
  // Typed anywhere in the window. A key that Tab went to is pressed with Enter, like any other button.
  body.parentElement?.addEventListener(
    'keydown',
    (event) => {
      const key = Object.hasOwn(TYPED, event.key) ? TYPED[event.key] : undefined;
      if (!key || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'Enter' && (event.target as Element).closest('button')) return;
      event.preventDefault();
      enter(key);
    },
    { signal },
  );
  if (body.parentElement?.contains(document.activeElement)) display.focus();
};
