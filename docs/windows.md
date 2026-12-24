# Adding a window

Your own code goes into `windows/`, a folder that you make, and leans on one file, [`src/public.ts`](../src/public.ts). What it exports is stable. Everything else in `src/` may change at any time, and the linter stops you from importing it by accident.

## A whole example

1. Make the file `windows/countdown.ts`:

   ```ts
   import { defineWindow, el } from '../src/public.ts';

   export const countdown = defineWindow({
     id: 'countdown',
     title: 'Countdown',
     icon: 'clock',
     size: { width: 320, height: 200 },
     mount(body, { signal, close }) {
       const left = el('p', { role: 'timer' });
       const show = () => {
         const newYear = new Date(new Date().getFullYear() + 1, 0, 1);
         const hours = Math.ceil((newYear.getTime() - Date.now()) / 3_600_000);
         left.textContent = `${hours} hours until the new year.`;
       };
       show();
       const timer = setInterval(show, 1000);
       signal.addEventListener('abort', () => clearInterval(timer));

       const done = el('button', { type: 'button', class: 'button' }, 'Close');
       done.addEventListener('click', close);
       body.append(el('div', { class: 'prose' }, el('h2', {}, 'Countdown'), left, done));
     },
   });
   ```

2. Add it to the list in `windows.config.ts`:

   ```ts
   import { builtIn, type WindowDefinition } from './src/public.ts';
   import { countdown } from './windows/countdown.ts';

   export const windows: readonly WindowDefinition[] = [
     countdown,
     builtIn.about,
     builtIn.terminal,
     builtIn.assistant,
     builtIn.controls,
     builtIn.archive,
     builtIn.music,
     builtIn.story,
     builtIn.calculator,
     builtIn.pinball,
   ];
   ```

3. Look at it with `npm run dev`, which also names any mistake on the page. Look at the width of a phone too: buttons and fields are taller there, so a window may need more height. The shortcut, the Start menu item, the title bar, the taskbar button and the terminal command `START COUNTDOWN` are made for you.

## The interface

| In `defineWindow`             | What it is                                                                                                                                                                                   |
| ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `id`                          | Its own short name: a lower-case letter, then more of them, digits and dashes                                                                                                                |
| `title`, `size`               | The title bar, and the size it opens at                                                                                                                                                      |
| `icon`                        | One of these names: `book`, `calculator`, `cassette`, `clock`, `computer`, `drawers`, `floppy`, `pinball`, `power`, `sliders`, `speech`, `terminal`. Or `{ pixels }`, 16 lines of 16 letters |
| `openAtStart`                 | Open it with the desktop                                                                                                                                                                     |
| `opensFilled(area)`           | Given the size of the desktop, whether it opens maximised, as the music window does on a phone held sideways                                                                                 |
| `mount(body, context)`        | Fills the window each time it is opened                                                                                                                                                      |
| `context.signal`              | Aborted when the window closes. Give it to every listener on the page, timer and request                                                                                                     |
| `context.open(id)`, `close()` | Opens another window, or closes this one                                                                                                                                                     |
| `load` in place of `mount`    | For a large window: `load: () => import('./windows/big.ts')`, where that file exports `mount`. Its code is fetched when the window is first opened                                           |

`src/public.ts` also gives you `el(tag, attributes, ...children)`, which builds an element and never reads markup; `copyButton(label, text)`, where `text` is a function that gives back what to copy; and `createGauge(label)`, a progress bar that gives back `{ element, set }`, where `set(40)` fills 40 percent.

For looks, use these classes: `prose`, `row`, `button`, `field`, `group`, `choice` and `well`. The Control Sampler window shows each of them. In a style sheet of your own, use the variables in [`src/styles/tokens.css`](../src/styles/tokens.css), and your window follows the theme.

In a drawing, a dot is see-through and each letter is a colour: `k` black, `w` white, `g` light grey, `s` dark grey, `t` teal, `r` red, `b` blue, `n` green, `d` the deeper desktop colour.

## What is stable

| Stable                                                  | Internal                                        |
| ------------------------------------------------------- | ----------------------------------------------- |
| Everything `src/public.ts` exports                      | Every other module in `src/`                    |
| The settings in the five configuration files            | How they are read                               |
| The classes named above, and the names in `tokens.css`  | All other classes and the structure of the page |
| `llms.txt` and `archive.json`, as the build writes them | `scripts/` and the steps of the workflows       |
