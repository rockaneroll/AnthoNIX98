import { reducedMotion } from '../../session/screen.ts';
import type { WindowModule } from '../../shell/app.ts';
import { el } from '../../ui/element.ts';
import { setAttribute, setText } from '../../ui/update.ts';
import { drawBackdrop } from './backdrop.ts';
import { readColours } from './colours.ts';
import { listen } from './controls.ts';
import { createMachine } from './game.ts';
import { best, createPanel, notice } from './panel.ts';
import { STEPS } from './physics.ts';
import { drawScene } from './scene.ts';
import { createSpeaker } from './sounds.ts';
import { TABLE } from './table.ts';

/** A slower picture than this makes the game slower instead of letting the ball jump. */
const LONGEST_FRAME = 0.05;
const BLINK_MS = 320;
const BEAM_MS = 3600;

export const mount: WindowModule['mount'] = (body, { signal }) => {
  const window = body.parentElement ?? body;
  const touch = matchMedia('(pointer: coarse)').matches;
  let silent = false;
  let paused = false;
  let record = best.read();
  let last = 0;
  let owed = 0;
  let frame = 0;

  const canvas = el('canvas', { 'aria-hidden': 'true' });
  const note = el('p', { class: 'pinball__note' });
  const table = el(
    'div',
    {
      class: 'pinball__table',
      'data-focus': true,
      tabindex: 0,
      role: 'application',
      'aria-label':
        'Pinball table. Enter starts a game, Space is the spring, Z and slash are the flippers.',
    },
    canvas,
    note,
  );
  const fresh = el('button', { type: 'button', class: 'button' }, 'New game');
  const sound = el('button', { type: 'button', class: 'button', 'aria-pressed': 'true' }, 'Sound');
  const panel = createPanel([fresh, sound]);
  body.append(
    el('div', { class: 'pinball' }, el('div', { class: 'pinball__room' }, table, panel.element)),
  );

  const speaker = createSpeaker(() => silent, signal);
  const machine = createMachine((heard) => speaker.play(heard));
  const { game } = machine;
  const colours = readColours(table);
  const pen = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  const running = () => game.phase !== 'off' && !paused;

  function draw(now: number) {
    if (game.night.score > record) {
      record = game.night.score;
      best.keep(record);
    }
    panel.render(game, record);
    const says = notice(game, paused, touch);
    setText(note, says);
    note.hidden = !says;
    if (!pen || !canvas.width) return;
    const still = reducedMotion();
    pen.setTransform(1, 0, 0, 1, 0, 0);
    pen.drawImage(backdrop, 0, 0);
    pen.scale(canvas.width / TABLE.width, canvas.height / TABLE.length);
    drawScene(pen, game, colours, {
      blink: still || Math.floor(now / BLINK_MS) % 2 === 0,
      beam: still ? Math.PI * 0.75 : (now / BEAM_MS) * Math.PI * 2,
    });
  }

  function tick(now: number) {
    frame = 0;
    owed += Math.min(LONGEST_FRAME, (now - last) / 1000);
    last = now;
    for (; owed >= 1 / STEPS; owed -= 1 / STEPS) machine.step(controls.keys);
    draw(now);
    run();
  }

  /** Asks for the next picture while a game goes on, and for none otherwise. */
  function run() {
    if (!running() || frame || signal.aborted) return;
    frame = requestAnimationFrame(tick);
  }

  function go() {
    paused = false;
    last = performance.now();
    owed = 0;
    draw(last);
    run();
  }

  function start() {
    machine.start();
    go();
  }

  function pause() {
    if (!running()) return;
    paused = true;
    controls.release();
    draw(performance.now());
  }

  const controls = listen(
    { window, body, table },
    {
      wake() {
        if (running()) return false;
        if (paused) go();
        else start();
        return true;
      },
      pause: () => (paused ? go() : pause()),
      nudge: (way) => machine.nudge(way),
      waiting: () => game.phase === 'ready' && !game.pull,
    },
    signal,
  );

  fresh.addEventListener('click', start);
  sound.addEventListener('click', () => {
    silent = !silent;
    setAttribute(sound, 'aria-pressed', String(!silent));
  });
  // A press with the mouse leaves the keyboard at the table, where Space is the spring.
  for (const button of [fresh, sound])
    button.addEventListener('mousedown', (event) => {
      event.preventDefault();
      table.focus({ preventScroll: true });
    });

  for (const type of ['pointerup', 'keydown', 'click'])
    window.addEventListener(type, () => speaker.wake(), { signal });

  // Nobody plays a table that cannot be seen or does not have the keyboard.
  window.addEventListener(
    'focusout',
    (event) => {
      if (!window.contains((event as FocusEvent).relatedTarget as Node | null)) pause();
    },
    { signal },
  );
  document.addEventListener('visibilitychange', () => document.hidden && pause(), { signal });
  signal.addEventListener('abort', () => cancelAnimationFrame(frame), { once: true });

  /** Draws the table again, as sharp as the screen is, when the window has another size. */
  const resized = new ResizeObserver(() => {
    const wide = Math.round(canvas.clientWidth * devicePixelRatio);
    if (!wide || wide === canvas.width) return;
    for (const sheet of [canvas, backdrop]) {
      sheet.width = wide;
      sheet.height = Math.round((wide * TABLE.length) / TABLE.width);
    }
    const under = backdrop.getContext('2d');
    if (!under) return;
    under.scale(canvas.width / TABLE.width, canvas.height / TABLE.length);
    drawBackdrop(under, colours);
    draw(performance.now());
  });
  resized.observe(canvas);
  signal.addEventListener('abort', () => resized.disconnect(), { once: true });

  draw(0);
  if (window.contains(document.activeElement)) table.focus();
};
