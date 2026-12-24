import type { Keys } from './state.ts';

/** Keys by their place on the keyboard, so that the outer two of the bottom row work in every country. */
const HELD: Readonly<Record<string, keyof Keys>> = {
  KeyZ: 'left',
  ArrowLeft: 'left',
  Slash: 'right',
  ArrowRight: 'right',
  Space: 'spring',
  ArrowDown: 'spring',
};

export interface Actions {
  /** Starts a game or goes on with a paused one, and says whether it did: then the press does nothing else. */
  wake(): boolean;
  pause(): void;
  nudge(way: number): void;
  /** Whether a press on the table takes hold of the spring now. The next one is a flipper already. */
  waiting(): boolean;
}

/**
 * Listens for keys anywhere in the window, for the mouse on the table, and for fingers beside it too: a thumb on a
 * flipper would hide it.
 */
export function listen(
  { window, body, table }: Readonly<Record<'window' | 'body' | 'table', HTMLElement>>,
  does: Actions,
  signal: AbortSignal,
) {
  const pressed: Record<keyof Keys, Set<string>> = {
    left: new Set(),
    right: new Set(),
    spring: new Set(),
  };
  const keys: Keys = { left: false, right: false, spring: false };
  const update = () => {
    for (const name of ['left', 'right', 'spring'] as const) keys[name] = pressed[name].size > 0;
  };
  const letGo = (by: string) => {
    for (const set of Object.values(pressed)) set.delete(by);
    update();
  };

  const act: Readonly<Record<string, () => void>> = {
    KeyX: () => does.nudge(1),
    Period: () => does.nudge(-1),
    KeyP: () => does.pause(),
    Enter: () => void does.wake(),
  };
  window.addEventListener(
    'keydown',
    (event) => {
      const { code, repeat, ctrlKey, metaKey, altKey, target } = event as KeyboardEvent;
      if (ctrlKey || metaKey || altKey) return;
      // A button that Tab went to is pressed with Space and Enter, like any other.
      if ((code === 'Space' || code === 'Enter') && (target as Element).closest('button')) return;
      const held = Object.hasOwn(HELD, code) ? HELD[code] : undefined;
      const once = Object.hasOwn(act, code) ? act[code] : undefined;
      if (!held && !once) return;
      event.preventDefault();
      if (repeat) return;
      if (once) return once();
      if (!held || does.wake()) return;
      pressed[held].add(code);
      update();
    },
    { signal },
  );
  window.addEventListener('keyup', (event) => letGo((event as KeyboardEvent).code), { signal });

  body.addEventListener(
    'pointerdown',
    (event) => {
      const at = event.target as Element;
      if (event.button !== 0 || at.closest('button')) return;
      if (event.pointerType === 'mouse' && !table.contains(at)) return;
      event.preventDefault();
      table.focus({ preventScroll: true });
      if (does.wake()) return;
      const { left, width } = table.getBoundingClientRect();
      const side = event.clientX < left + width / 2 ? 'left' : 'right';
      pressed[does.waiting() ? 'spring' : side].add(`pointer${event.pointerId}`);
      update();
    },
    { signal },
  );
  for (const type of ['pointerup', 'pointercancel'] as const)
    document.addEventListener(type, ({ pointerId }) => letGo(`pointer${pointerId}`), { signal });

  return {
    keys,
    /** Lets go of everything, as when the window loses the keyboard with a key held down. */
    release() {
      for (const set of Object.values(pressed)) set.clear();
      update();
    },
  };
}
