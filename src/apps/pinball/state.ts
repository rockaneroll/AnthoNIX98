import type { Ball, Flipper } from './physics.ts';
import type { Night } from './rules.ts';

/** How many balls a game has. */
export const BALLS = 3;

export type Phase =
  /** Waits for a new game. */
  | 'off'
  /** The ball lies on the spring. */
  | 'ready'
  | 'play'
  /** The lighthouse has the ball. */
  | 'held'
  /** The ball is lost and the next one not there yet. */
  | 'between';

export interface Keys {
  left: boolean;
  right: boolean;
  spring: boolean;
}

export interface Game {
  readonly night: Night;
  readonly ball: Ball;
  readonly flippers: readonly [left: Flipper, right: Flipper];
  readonly phase: Phase;
  /** The ball being played, from 1. */
  readonly turn: number;
  /** How far the spring is drawn, from 0 to 1. */
  readonly pull: number;
  readonly tilted: boolean;
  /** Whether a ball lost now would come back. */
  readonly safe: boolean;
  /** Seconds left of a flash, by what was hit: "buoy0", "sling1". */
  readonly flashes: ReadonlyMap<string, number>;
  /** How far the wheel has been turned, in turns. */
  readonly wheel: number;
}

export interface Machine {
  readonly game: Game;
  start(): void;
  /** Moves everything on by one step of 1/STEPS second. */
  step(keys: Readonly<Keys>): void;
  /** Pushes the table: -1 from the right, 1 from the left. */
  nudge(way: number): void;
}
