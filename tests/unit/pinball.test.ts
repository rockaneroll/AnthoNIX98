import { expect, test } from 'vitest';
import { createMachine } from '../../src/apps/pinball/game.ts';
import { STEPS } from '../../src/apps/pinball/physics.ts';
import type { Sound } from '../../src/apps/pinball/rules.ts';
import { BALLS, type Keys, type Machine } from '../../src/apps/pinball/state.ts';
import { BALL, LANE, LIGHT, ROLLS, TABLE } from '../../src/apps/pinball/table.ts';

const NONE: Keys = { left: false, right: false, spring: false };
const SPRING: Keys = { ...NONE, spring: true };

/** The same numbers from 0 to 1 in each run. */
function dice(seed: number) {
  let now = seed;
  return () => (now = (now * 16_807) % 2_147_483_647) / 2_147_483_647;
}

function started(seed = 1) {
  const heard: Sound[] = [];
  const machine = createMachine((sound) => heard.push(sound), dice(seed));
  machine.start();
  return { machine, game: machine.game, heard };
}

function run({ step }: Machine, seconds: number, keys: Readonly<Keys> = NONE, until = () => false) {
  for (let i = 0; i < seconds * STEPS && !until(); i += 1) step(keys);
}

/** Plays the ball on from here, as if it had just come there. */
function put({ machine, game }: ReturnType<typeof started>, x: number, y: number, vx = 0, vy = 0) {
  run(machine, 0.4, SPRING);
  machine.step(NONE);
  expect(game.phase).toBe('play');
  Object.assign(game.ball, { x, y, vx, vy });
}

test('the longer the spring is held, the faster the ball leaves, up to its end', () => {
  const speeds = [0.1, 0.5, 1.1, 3].map((seconds) => {
    const { machine, game } = started();
    run(machine, seconds, SPRING);
    expect(game.phase).toBe('ready');
    machine.step(NONE);
    return -game.ball.vy;
  });
  expect(speeds[1]).toBeGreaterThan(speeds[0] ?? 0);
  expect(speeds[2]).toBeGreaterThan(speeds[1] ?? 0);
  expect(speeds[3]).toBeCloseTo(speeds[2] ?? 0, -1);
});

test('however far the spring is drawn, the ball gets into play or back onto the spring', () => {
  for (let pull = 0.05; pull <= 1.1; pull += 0.05) {
    const { machine, game } = started();
    run(machine, pull, SPRING);
    machine.step(NONE);
    run(machine, 6, NONE, () => game.phase === 'ready' || game.ball.x < LANE.left - BALL);
    expect(game.phase === 'ready' || game.ball.x < LANE.left, `${pull}`).toBe(true);
  }
});

test('a flipper sends a ball that rolls down it back up the table', () => {
  for (const [side, x] of [
    ['left', 118],
    ['right', 160],
  ] as const) {
    const play = started();
    put(play, x, 456, 0, 60);
    let highest = TABLE.length;
    run(play.machine, 1.2, { ...NONE, [side]: true }, () => {
      highest = Math.min(highest, play.game.ball.y);
      return false;
    });
    expect(highest, side).toBeLessThan(250);
  }
});

test('the ball never leaves the table and never lies still for long, whoever plays', () => {
  for (let seed = 1; seed <= 12; seed += 1) {
    const { machine, game } = started(seed);
    const chance = dice(seed * 77);
    const keys = { ...NONE };
    let still = 0;
    for (let i = 0; i < 60 * STEPS && game.phase !== 'off'; i += 1) {
      if (i % 40 === 0) {
        keys.left = chance() < 0.4;
        keys.right = chance() < 0.4;
        keys.spring = game.phase === 'ready' && chance() < 0.9;
      }
      machine.step(keys);
      if (game.phase !== 'play') continue;
      const { x, y, vx, vy } = game.ball;
      if (x < BALL || x > TABLE.width - BALL || y < 0 || !Number.isFinite(x + y))
        expect.fail(`game ${seed}: the ball is at ${x}, ${y}`);
      still = Math.hypot(vx, vy) < 12 ? still + 1 : 0;
      if (still > 3 * STEPS) expect.fail(`game ${seed}: the ball lies at ${x}, ${y}`);
    }
  }
});

test('from every place a ball rolls down by itself: no gap holds it', () => {
  // Rows without a buoy, a kicker or a bend of the wall, which would have the ball inside them.
  for (let x = 24.5; x <= 262; x += 12)
    for (const y of [40, 110, 290, 440]) {
      const play = started(x + y);
      put(play, x, y);
      let still = 0;
      let longest = 0;
      const { game } = play;
      run(play.machine, 25, NONE, () => {
        still = Math.hypot(game.ball.vx, game.ball.vy) < 12 ? still + 1 : 0;
        longest = Math.max(longest, still / STEPS);
        return game.phase !== 'play';
      });
      expect(longest, `${x}, ${y}`).toBeLessThan(2.4);
      expect(game.phase, `${x}, ${y}`).not.toBe('play');
    }
});

test('one step is shorter than the ball and the thinnest wall together, so nothing is jumped over', () => {
  // The fastest thing there is: the spring, let go at its end, and everything that pushes along.
  let fastest = 0;
  for (let seed = 20; seed < 26; seed += 1) {
    const { machine, game } = started(seed);
    for (let i = 0; i < 60 * STEPS && game.phase !== 'off'; i += 1) {
      const up = i % 200 < 60;
      machine.step({ left: up, right: up, spring: game.phase === 'ready' && game.pull < 1 });
      fastest = Math.max(fastest, Math.hypot(game.ball.vx, game.ball.vy));
    }
  }
  expect(fastest).toBeGreaterThan(1000);
  expect(fastest / STEPS).toBeLessThan(BALL);
});

test('a ball lost at once comes back, but once for each ball, and after three the night is over', () => {
  const play = started();
  const { machine, game, heard } = play;
  const lose = () => {
    put(play, 139, TABLE.length - 5, 0, 300);
    run(machine, 3, NONE, () => game.phase === 'ready' || game.phase === 'off');
  };
  for (let ball = 1; ball <= BALLS; ball += 1) {
    expect(game.turn).toBe(ball);
    expect(game.safe).toBe(true);
    lose();
    expect(game.turn).toBe(ball);
    expect(game.safe).toBe(false);
    lose();
  }
  expect(game.phase).toBe('off');
  expect(heard.filter((sound) => sound === 'drain')).toHaveLength(BALLS);
});

test('a ball that was won is played before the next one', () => {
  const play = started();
  const { machine, game } = play;
  game.night.extra = 1;
  put(play, 139, TABLE.length - 5, 0, 300);
  run(machine, 1);
  put(play, 139, TABLE.length - 5, 0, 300);
  run(machine, 2);
  expect(game.night.extra).toBe(0);
  expect(game.turn).toBe(1);
  expect(game.phase).toBe('ready');
});

test('the tug brings one ball back, on either side', () => {
  for (const x of ROLLS.outlanes) {
    const play = started();
    const { machine, game } = play;
    put(play, x, ROLLS.outlane - 6, 0, 120);
    run(machine, 0.2);
    expect(game.ball.vy, `${x}`).toBeLessThan(-300);
    expect(game.night.tug).toBe(false);
    Object.assign(game.ball, { x, y: ROLLS.outlane - 6, vx: 0, vy: 120 });
    run(machine, 0.2);
    expect(game.ball.vy, `${x}`).toBeGreaterThan(0);
  }
});

test('the lighthouse holds the ball for a moment and gives it back', () => {
  const play = started();
  const { machine, game } = play;
  put(play, LIGHT.x, LIGHT.y + 14, 0, -120);
  run(machine, 0.3);
  expect(game.phase).toBe('held');
  run(machine, 1);
  expect(game.phase).toBe('play');
  run(machine, 0.5);
  expect(game.ball.y).toBeGreaterThan(LIGHT.y + 15);
});

test('pushing the table moves the ball, and pushing it too much stops the flippers for this ball', () => {
  const play = started();
  const { machine, game, heard } = play;
  put(play, 139, 300);
  machine.nudge(1);
  expect(game.ball.vx).toBeGreaterThan(0);
  expect(game.tilted).toBe(false);
  machine.nudge(-1);
  machine.nudge(-1);
  expect(game.tilted).toBe(true);
  expect(heard).toContain('tilt');
  const before = game.flippers.map(({ angle }) => angle);
  run(machine, 0.1, { left: true, right: true, spring: false });
  expect(game.flippers.map(({ angle }) => angle)).toEqual(before);
  // Neither does this ball come back.
  run(machine, 0.01);
  expect(game.safe).toBe(false);
});

test('what was said goes after a few seconds', () => {
  const play = started();
  play.game.night.said = 'All three boats are through.';
  run(play.machine, 4);
  expect(play.game.night.said).not.toBe('');
  run(play.machine, 2);
  expect(play.game.night.said).toBe('');
});
