import { ARCH, BALL, type Bar, type FlipperPlace, type Round, type Solid } from './table.ts';

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

export interface Flipper extends FlipperPlace {
  angle: number;
  /** How fast it turns right now, in radians a second. */
  spin: number;
}

/** Steps in a second. At its top speed a ball moves less than half its own radius in one, so it passes no wall. */
export const STEPS = 480;
const TOP_SPEED = 1500;
const GRAVITY = 540;
/** Below this speed into a wall the ball stays on it instead of trembling. */
const SOFT = 14;
const DRAG = 0.06;
const GRIP = 0.012;
/** Hits softer than this kick nothing: the ball only leans on it. */
const TOUCH = 24;

const FLIP_UP = 19;
const FLIP_DOWN = 11;
const FLIPPER: Solid = { part: 'flipper', id: 0, bounce: 0.35 };
const ARCH_WALL: Solid = { part: 'arch', id: 0, bounce: 0.25 };

/** Moves the ball for one step. */
export function fall(ball: Ball, dt: number): void {
  ball.vy += GRAVITY * dt;
  const keep = 1 - DRAG * dt;
  const speed = Math.hypot(ball.vx, ball.vy);
  const scale = speed > TOP_SPEED ? TOP_SPEED / speed : keep;
  ball.vx *= scale;
  ball.vy *= scale;
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
}

/**
 * Puts the ball back on the outside of what it ran into and turns it round. (nx, ny) points at the ball, `depth` is how
 * far it is inside, and (sx, sy) is how the surface itself moves there. Returns the speed of the hit, 0 for none.
 */
function push(
  ball: Ball,
  solid: Solid,
  nx: number,
  ny: number,
  depth: number,
  sx = 0,
  sy = 0,
): number {
  ball.x += nx * depth;
  ball.y += ny * depth;
  const into = -((ball.vx - sx) * nx + (ball.vy - sy) * ny);
  if (into <= 0) return 0;
  let out = into < SOFT ? 0 : into * solid.bounce;
  if (solid.kick && into > TOUCH) out = Math.max(out, solid.kick);
  const along = ((ball.vy - sy) * nx - (ball.vx - sx) * ny) * (1 - GRIP);
  ball.vx = sx + nx * out - ny * along;
  ball.vy = sy + ny * out + nx * along;
  return into;
}

export function hitRound(ball: Ball, round: Round): number {
  const dx = ball.x - round.x;
  const dy = ball.y - round.y;
  const far = Math.hypot(dx, dy) || 1;
  const depth = round.r + BALL - far;
  return depth > 0 ? push(ball, round, dx / far, dy / far, depth) : 0;
}

/** How far along a line, from 0 to 1, the point closest to the ball is. */
function nearest(ball: Ball, ax: number, ay: number, bx: number, by: number): number {
  const [dx, dy] = [bx - ax, by - ay];
  const t = ((ball.x - ax) * dx + (ball.y - ay) * dy) / (dx * dx + dy * dy || 1);
  return Math.max(0, Math.min(1, t));
}

export function hitBar(ball: Ball, bar: Bar): number {
  const { ax, ay, bx, by } = bar;
  const t = nearest(ball, ax, ay, bx, by);
  const dx = ball.x - (ax + (bx - ax) * t);
  const dy = ball.y - (ay + (by - ay) * t);
  const far = Math.hypot(dx, dy) || 1;
  const depth = bar.half + BALL - far;
  if (depth <= 0) return 0;
  // The gate holds only what comes down on it from the table.
  if (bar.part === 'gate' && (ball.vy < 0 || dy > 0)) return 0;
  return push(ball, bar, dx / far, dy / far, depth);
}

/** The arch holds the ball from outside. */
export function hitArch(ball: Ball): number {
  if (ball.y > ARCH.y) return 0;
  const dx = ARCH.x - ball.x;
  const dy = ARCH.y - ball.y;
  const far = Math.hypot(dx, dy) || 1;
  const depth = far + BALL + 2 - ARCH.r;
  return depth > 0 ? push(ball, ARCH_WALL, dx / far, dy / far, depth) : 0;
}

export const createFlipper = (place: FlipperPlace): Flipper => ({
  ...place,
  angle: place.rest,
  spin: 0,
});

/** Turns a flipper towards where it is wanted. */
export function turn(flipper: Flipper, pressed: boolean, dt: number): void {
  const goal = pressed ? flipper.up : flipper.rest;
  const most = (pressed ? FLIP_UP : FLIP_DOWN) * dt;
  const before = flipper.angle;
  flipper.angle += Math.max(-most, Math.min(most, goal - before));
  flipper.spin = (flipper.angle - before) / dt;
}

export function hitFlipper(ball: Ball, flipper: Flipper): number {
  const { x, y, length, wide, narrow, angle, spin } = flipper;
  const t = nearest(ball, x, y, x + Math.cos(angle) * length, y + Math.sin(angle) * length);
  const [cx, cy] = [Math.cos(angle) * length * t, Math.sin(angle) * length * t];
  const dx = ball.x - x - cx;
  const dy = ball.y - y - cy;
  const far = Math.hypot(dx, dy) || 1;
  const depth = wide + (narrow - wide) * t + BALL - far;
  return depth > 0 ? push(ball, FLIPPER, dx / far, dy / far, depth, -spin * cy, spin * cx) : 0;
}
