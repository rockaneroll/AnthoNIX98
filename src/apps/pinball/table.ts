/**
 * The table, seen from above, in units of its own: 300 wide and 500 long, y growing towards the player. Drawn for this
 * project, like everything on it. A ball is 14 units across, so every gap is either wider than that or closed.
 */
export const TABLE = { width: 300, length: 500 };
export const BALL = 7;
/** The middle between the flippers. */
export const MIDDLE = 139;

export type Part =
  'wall' | 'rubber' | 'sling' | 'buoy' | 'boat' | 'signal' | 'gate' | 'flipper' | 'arch';

export interface Solid {
  readonly part: Part;
  readonly id: number;
  /** How much of the speed into it comes back out. */
  readonly bounce: number;
  /** The least speed it sends the ball away with, when hit hard enough. */
  readonly kick?: number;
}

/** A wall from a to b, `half` thick on each side, with round ends. */
export interface Bar extends Solid {
  readonly ax: number;
  readonly ay: number;
  readonly bx: number;
  readonly by: number;
  readonly half: number;
}

export interface Round extends Solid {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

type Point = readonly [x: number, y: number];
const mirrored = ([x, y]: Point): Point => [2 * MIDDLE - x, y];

const bar = (a: Point, b: Point, half: number, solid: Partial<Solid> = {}): Bar => ({
  part: 'wall',
  id: 0,
  bounce: 0.4,
  ...solid,
  ax: a[0],
  ay: a[1],
  bx: b[0],
  by: b[1],
  half,
});

const path = (points: readonly Point[], half: number, solid: Partial<Solid> = {}) =>
  points.slice(1).map((point, i) => bar(points[i] ?? point, point, half, solid));

/** The half circle over the top, which the ball runs along on the inside. */
export const ARCH = { x: 151, y: 141, r: 141 };

/** The lane at the right, where a ball starts: its middle, its mouth, and where the ball waits. */
export const LANE = { x: 282, mouth: 150, rest: 466, left: 271 };

const SIDE: readonly Point[] = [
  [10, 318],
  [24, 346],
  [24, 362],
  [10, 392],
];
/** Its end is level with the top of a resting flipper, so that a ball rolls on without a step. */
const GUIDE: readonly Point[] = [
  [34, 390],
  [34, 418],
  [91, 451],
];
/** The kickers above the flippers: the first two points are the face that kicks. */
export const SLINGS: readonly (readonly Point[])[] = [
  [
    [59, 366],
    [88, 424],
    [59, 406],
  ],
  [
    [59, 366],
    [88, 424],
    [59, 406],
  ].map(([x = 0, y = 0]) => mirrored([x, y])),
];

/** The lighthouse stands on a cup that opens towards the player. A ball in it is held for a moment. */
export const LIGHT = { x: 222, y: 180, reach: 11 };
const CUP: readonly Point[] = [
  [200, 205],
  [206, 178],
  [222, 162],
  [238, 178],
  [244, 205],
];

export const RAILS: readonly (readonly Point[])[] = [
  // Left wall and right wall, from the arch to the drain.
  [[10, 141], ...SIDE, [10, 505]],
  [
    [292, 141],
    [292, 505],
  ],
  // Between the table and the lane.
  [
    [270, 152],
    [270, 505],
  ],
  SIDE.map(mirrored),
  GUIDE,
  // The way out on the right has no tug, so it is narrower.
  [[244, 387], ...GUIDE.slice(1).map(mirrored)],
  // The way round the back, on the left.
  [
    [37, 164],
    [37, 300],
  ],
  CUP,
];

/** The four lanes at the top, between five short posts. */
export const LANES = [103, 127, 151, 175] as const;
export const LANE_LETTERS = ['T', 'I', 'D', 'E'] as const;
export const POSTS = [91, 115, 139, 163, 187] as const;
export const LANE_TOP = 62;
export const LANE_END = 88;

export const BUOYS: readonly Round[] = [
  [92, 150],
  [160, 150],
  [126, 202],
].map(([x = 0, y = 0], id) => ({ part: 'buoy', id, bounce: 0.6, kick: 330, x, y, r: 16 }));

/** Three boats along the way round, which sink into the table when they are hit, and three signals across from them. */
export const BOATS: readonly Bar[] = [196, 226, 256].map((y, id) =>
  bar([41, y - 10], [41, y + 10], 3, { part: 'boat', id, bounce: 0.35 }),
);
export const SIGNALS: readonly Bar[] = [204, 236, 268].map((y, id) =>
  bar([266, y - 9], [266, y + 9], 3, { part: 'signal', id, bounce: 0.5 }),
);

/** Lets a ball out of the lane and none back in. It slopes, so that a ball on it rolls onto the table. */
export const GATE = bar([270, 152], [293, 136], 1, { part: 'gate', bounce: 0.3 });

/** Everything that never moves. */
export const BARS: readonly Bar[] = [
  ...RAILS.flatMap((points) => path(points, 2)),
  ...POSTS.flatMap((x) =>
    path(
      [
        [x, LANE_TOP],
        [x, LANE_END],
      ],
      2,
      { bounce: 0.3 },
    ),
  ),
  ...SLINGS.flatMap(([a, b, c], id) =>
    a && b && c
      ? [
          bar(a, b, 3, { part: 'sling', id, bounce: 0.5, kick: 250 }),
          ...path([b, c, a], 3, { part: 'rubber', bounce: 0.5 }),
        ]
      : [],
  ),
  GATE,
];

/** Places a ball rolls over. */
export const ROLLS = {
  /** The wheel on the way round, which the ball turns as it goes by. */
  wheel: { x: 23, y: 240, half: 12 },
  inlanes: [46, 232],
  outlanes: [22, 256],
  inlane: 398,
  outlane: 420,
} as const;

export interface FlipperPlace {
  readonly x: number;
  readonly y: number;
  readonly length: number;
  readonly wide: number;
  readonly narrow: number;
  /** Angles from the pivot to the tip: resting, and pressed. */
  readonly rest: number;
  readonly up: number;
}

const REST = 0.52;
const UP = -0.5;
export const FLIPPERS: readonly [left: FlipperPlace, right: FlipperPlace] = [
  { x: 89, y: 456, length: 43, wide: 7.5, narrow: 4.5, rest: REST, up: UP },
  { x: 189, y: 456, length: 43, wide: 7.5, narrow: 4.5, rest: Math.PI - REST, up: Math.PI - UP },
];
