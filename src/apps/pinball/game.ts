import {
  createFlipper,
  fall,
  hitArch,
  hitBar,
  hitFlipper,
  hitRound,
  STEPS,
  turn,
} from './physics.ts';
import { count, newBall, newNight, shiftLanes, type Event, type Sound } from './rules.ts';
import { BALLS, type Keys, type Machine, type Phase } from './state.ts';
import {
  BALL,
  BARS,
  BOATS,
  BUOYS,
  FLIPPERS,
  LANE,
  LANE_END,
  LANE_TOP,
  LANES,
  LIGHT,
  ROLLS,
  SIGNALS,
  TABLE,
  type Part,
  type Solid,
} from './table.ts';

/** How long the spring takes to its end, and the speeds it gives there and when it is hardly drawn. */
const PULL_SECONDS = 1.1;
const LAUNCH = { least: 620, most: 1180 };
const HOLD_SECONDS = 0.9;
/** After a ball leaves the lighthouse, before it can be taken in again. */
const COOL_SECONDS = 0.8;
const BETWEEN_SECONDS = 1.1;
/** Lost sooner than this after its start, a ball comes back once. */
const SAVED_SECONDS = 10;
/** A ball that hardly moves for this long is lifted by a wave. */
const STUCK_SECONDS = 2.5;
const STILL = 12;
/** Pushing the table: each push adds one, a second takes half of one away, and too much stops the flippers. */
const TILT = 2.6;
const CALMING = 0.5;
/** How long the panel shows what just happened. */
const SAID_SECONDS = 5;
/** How long a lamp or a kicker shows that it was hit. */
const FLASH_SECONDS = 0.18;

/** What a hard enough hit on each part is to the rules. */
const COUNTS: Partial<Record<Part, 'buoy' | 'sling' | 'boat' | 'signal'>> = {
  buoy: 'buoy',
  sling: 'sling',
  boat: 'boat',
  signal: 'signal',
};
const HARD = 24;
/** How far a kick may turn aside, in radians, and how much of its speed may be missing. */
const SPREAD = 0.5;
const WEAKER = 0.35;

/** `chance` gives a number from 0 to 1, like Math.random: no kicker of a real table kicks twice the same way. */
export function createMachine(
  hear: (sound: Sound) => void = () => {},
  chance: () => number = Math.random,
): Machine {
  const dt = 1 / STEPS;
  const flashes = new Map<string, number>();
  const game = {
    night: newNight(),
    ball: { x: LANE.x, y: LANE.rest, vx: 0, vy: 0 },
    flippers: [createFlipper(FLIPPERS[0]), createFlipper(FLIPPERS[1])] as const,
    phase: 'off' as Phase,
    turn: 0,
    pull: 0,
    tilted: false,
    safe: false,
    flashes,
    wheel: 0,
  };
  const { ball, flippers } = game;
  const before = { left: false, right: false };
  const were = { x: 0, y: 0 };
  let timer = 0;
  let still = 0;
  let shaking = 0;
  let spin = 0;
  let saver = 0;
  let saved = false;
  let told = '';
  let telling = 0;

  const tell = (event: Event) => hear(count(game.night, event));
  const flash = (name: string) => flashes.set(name, FLASH_SECONDS);

  function serve() {
    Object.assign(ball, { x: LANE.x, y: LANE.rest, vx: 0, vy: 0 });
    Object.assign(game, { phase: 'ready', pull: 0, tilted: false, safe: !saved });
    shaking = 0;
  }

  function lose() {
    spin = 0;
    if (game.safe) {
      saver = 0;
      saved = true;
      game.night.said = 'The tide brought it back.';
      hear('back');
      return serve();
    }
    game.phase = 'between';
    timer = BETWEEN_SECONDS;
    hear('drain');
  }

  /** What was said is taken away after a while, so that the panel shows what to do now. */
  function hush() {
    const { night } = game;
    if (night.said !== told) telling = SAID_SECONDS;
    else if (night.said && (telling -= dt) <= 0) night.said = '';
    told = night.said;
  }

  /** After a lost ball: the next one, a won one, or the end. */
  function next() {
    const { night } = game;
    if (night.extra > 0) night.extra -= 1;
    else game.turn += 1;
    if (game.turn > BALLS) {
      game.phase = 'off';
      return;
    }
    saved = false;
    night.said = '';
    newBall(night);
    serve();
  }

  /** The spring at the end of the lane. */
  function wait(keys: Readonly<Keys>) {
    if (keys.spring) {
      game.pull = Math.min(1, game.pull + dt / PULL_SECONDS);
    } else if (game.pull > 0) {
      ball.vy = -(LAUNCH.least + (LAUNCH.most - LAUNCH.least) * game.pull);
      Object.assign(game, { phase: 'play', pull: 0 });
      if (!saved) saver = SAVED_SECONDS;
      hear('launch');
    }
  }

  /** Tells of a hit that was hard enough to count. */
  function hit({ part, id, kick }: Solid, speed: number) {
    const at = COUNTS[part];
    if (!at || speed < HARD) return;
    if (kick) {
      const [turned, scale] = [(chance() - 0.5) * SPREAD, 1 - chance() * WEAKER];
      const [cos, sin] = [Math.cos(turned) * scale, Math.sin(turned) * scale];
      Object.assign(ball, { vx: ball.vx * cos - ball.vy * sin, vy: ball.vx * sin + ball.vy * cos });
    }
    flash(`${part}${id}`);
    tell(at === 'boat' || at === 'signal' ? { at, id } : { at });
  }

  function collide() {
    hitArch(ball);
    for (const bar of BARS) hit(bar, hitBar(ball, bar));
    for (const buoy of BUOYS) hit(buoy, hitRound(ball, buoy));
    // A boat that was hit is under water until all three are.
    for (const boat of BOATS) if (!game.night.boats[boat.id]) hit(boat, hitBar(ball, boat));
    for (const signal of SIGNALS) hit(signal, hitBar(ball, signal));
    for (const flipper of flippers) hitFlipper(ball, flipper);
  }

  /** Which way the ball went over a line in this step: 1 towards the player, -1 away, 0 if it did not. */
  const crossed = (line: number) =>
    were.y < line === ball.y < line ? 0 : Math.sign(ball.y - were.y);

  function roll() {
    if (crossed((LANE_TOP + LANE_END) / 2)) {
      const id = LANES.findIndex((x) => Math.abs(ball.x - x) < 12);
      if (id >= 0) tell({ at: 'lane', id });
    }
    const { wheel, inlanes, outlanes, inlane, outlane } = ROLLS;
    if (Math.abs(ball.x - wheel.x) < wheel.half && crossed(wheel.y)) {
      spin = Math.max(-9, Math.min(9, ball.vy / 90));
      tell({ at: 'wheel' });
    }
    if (inlanes.some((x) => Math.abs(ball.x - x) < 10) && crossed(inlane) === 1)
      tell({ at: 'inlane' });
    if (!outlanes.some((x) => Math.abs(ball.x - x) < 12) || crossed(outlane) !== 1) return;
    tell({ at: 'outlane' });
    if (!game.night.tug) return;
    game.night.tug = false;
    Object.assign(ball, { x: outlanes[ball.x > TABLE.width / 2 ? 1 : 0], vx: 0, vy: -640 });
    flash('tug');
    hear('back');
  }

  /** The wheel turns on for a while and counts each turn. */
  function turnWheel() {
    if (!spin) return;
    const turned = Math.floor(Math.abs(game.wheel));
    game.wheel += spin * dt;
    if (Math.floor(Math.abs(game.wheel)) !== turned) tell({ at: 'wheel' });
    spin *= 1 - 0.9 * dt;
    if (Math.abs(spin) < 0.4) spin = 0;
  }

  function play() {
    fall(ball, dt);
    collide();
    roll();
    timer -= dt;
    saver -= dt;
    game.safe = saver > 0 && !game.tilted;
    const { x, y, reach } = LIGHT;
    if (timer <= 0 && !game.tilted && Math.hypot(ball.x - x, ball.y - y) < reach) {
      Object.assign(ball, { x, y, vx: 0, vy: 0 });
      game.phase = 'held';
      timer = HOLD_SECONDS;
      tell({ at: 'light' });
      return;
    }
    if (ball.y > TABLE.length + BALL) return lose();
    // Back on the spring: the shot was too soft for the way round.
    if (ball.x > LANE.left && ball.y >= LANE.rest && ball.vy >= 0) return serve();
    still = Math.hypot(ball.vx, ball.vy) < STILL ? still + dt : 0;
    if (still < STUCK_SECONDS) return;
    still = 0;
    Object.assign(ball, { vx: ball.x < TABLE.width / 2 ? 90 : -90, vy: -260 });
  }

  function flip(keys: Readonly<Keys>) {
    const works = !game.tilted && game.phase !== 'off';
    for (const [i, side] of (['left', 'right'] as const).entries()) {
      const pressed = works && keys[side];
      if (pressed && !before[side]) {
        hear('flip');
        shiftLanes(game.night, side === 'left' ? -1 : 1);
      }
      before[side] = pressed;
      const flipper = flippers[i];
      if (flipper) turn(flipper, pressed, dt);
    }
  }

  return {
    game,
    start() {
      Object.assign(game, { night: newNight(), turn: 1, wheel: 0 });
      spin = 0;
      saved = false;
      flashes.clear();
      newBall(game.night);
      serve();
    },
    step(keys) {
      for (const [name, left] of flashes) {
        if (left > dt) flashes.set(name, left - dt);
        else flashes.delete(name);
      }
      shaking = Math.max(0, shaking - CALMING * dt);
      hush();
      flip(keys);
      turnWheel();
      Object.assign(were, { x: ball.x, y: ball.y });
      if (game.phase === 'ready') wait(keys);
      else if (game.phase === 'play') play();
      else if (game.phase === 'held' || game.phase === 'between') {
        timer -= dt;
        if (timer > 0) return;
        if (game.phase === 'between') return next();
        game.phase = 'play';
        timer = COOL_SECONDS;
        Object.assign(ball, { vx: -36, vy: 190 });
        hear('back');
      }
    },
    nudge(way) {
      if (game.phase !== 'play' || game.tilted) return;
      shaking += 1;
      ball.vx += way * 70;
      ball.vy -= 60;
      if (shaking < TILT) return;
      game.tilted = true;
      game.night.said = 'Too rough: the flippers stop until this ball is gone.';
      hear('tilt');
    },
  };
}
