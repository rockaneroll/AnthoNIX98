/**
 * What the table counts and says: the score, the lamps and the calls of the night. It knows nothing of where things
 * are or how they look.
 */
export type Event =
  | { readonly at: 'buoy' | 'sling' | 'inlane' | 'outlane' | 'wheel' | 'light' }
  | { readonly at: 'lane' | 'boat' | 'signal'; readonly id: number };

export type Sound =
  | 'flip'
  | 'launch'
  | 'buoy'
  | 'sling'
  | 'lane'
  | 'boat'
  | 'signal'
  | 'wheel'
  | 'light'
  | 'call'
  | 'done'
  | 'morning'
  | 'back'
  | 'drain'
  | 'tilt';

interface Call {
  /** From the log of the night shift: when it came, what it asked, and what the computer said. */
  readonly time: string;
  readonly asks: string;
  readonly says: string;
  readonly task: string;
  readonly counts: Event['at'];
  /** How many hits it takes, on whichever of them. */
  readonly takes: number;
}

export const CALLS: readonly Call[] = [
  {
    time: '02:10',
    asks: 'Is the water high?',
    says: 'Yes, until four.',
    task: 'Roll through the top lanes',
    counts: 'lane',
    takes: 4,
  },
  {
    time: '02:55',
    asks: 'Is the bridge open?',
    says: 'It is now. The boats are through.',
    task: 'Hit the boats on the left',
    counts: 'boat',
    takes: 3,
  },
  {
    time: '03:30',
    asks: 'Will it clear by morning?',
    says: 'It is clearing.',
    task: 'Ring the buoys',
    counts: 'buoy',
    takes: 8,
  },
  {
    time: '04:05',
    asks: 'Is anyone there?',
    says: 'I am on file until six.',
    task: 'Hit the signals on the right',
    counts: 'signal',
    takes: 5,
  },
];

export const POINTS = {
  buoy: 100,
  sling: 20,
  inlane: 500,
  outlane: 1000,
  wheel: 100,
  light: 1500,
  lane: 500,
  boat: 750,
  signal: 400,
  /** For the last of a set. */
  tide: 5000,
  fleet: 7500,
  signals: 4000,
  call: 25_000,
  morning: 100_000,
} as const;
export const TOP_TIDE = 5;

export interface Night {
  score: number;
  /** Everything counts this many times, until the ball is lost. */
  tide: number;
  readonly lanes: boolean[];
  /** The boats that were hit. */
  readonly boats: boolean[];
  readonly signals: boolean[];
  /** The tug brings one ball back from the way out on either side while its lamps are lit. */
  tug: boolean;
  /** The call that was taken, and how much of it is still to do. */
  call: number | undefined;
  left: number;
  readonly answered: boolean[];
  /** Balls won, to be played after the others. */
  extra: number;
  said: string;
}

export const newNight = (): Night => ({
  score: 0,
  tide: 1,
  lanes: [false, false, false, false],
  boats: [false, false, false],
  signals: [false, false, false],
  tug: true,
  call: undefined,
  left: 0,
  answered: CALLS.map(() => false),
  extra: 0,
  said: '',
});

/** What a new ball starts with. The lamps stay, and so does a call that was taken; otherwise somebody calls now. */
export function newBall(night: Night): void {
  night.tide = 1;
  night.tug = true;
  takeCall(night);
}

const add = (night: Night, points: number) => {
  night.score += points * night.tide;
};

/** Counts what the ball did, and gives back what to hear. */
export function count(night: Night, event: Event): Sound {
  add(night, POINTS[event.at]);
  // A ball that rolls to a flipper takes a call as well, but the lighthouse pays three times as much.
  if (event.at === 'light') return takeCall(night);
  if (event.at === 'inlane') return takeCall(night) === 'call' ? 'call' : 'lane';
  const set = 'id' in event ? setOf(night, event.at) : undefined;
  // A lamp that is lit already counts for points alone.
  const fresh = !set || !('id' in event) || !set[event.id];
  if (set && 'id' in event) set[event.id] = true;
  const asked = night.call === undefined ? undefined : CALLS[night.call];
  if (asked?.counts === event.at) night.left -= 1;
  const whole = fresh && set?.every(Boolean) === true;
  if (whole) finish(night, event.at);
  if (asked && night.left <= 0) return answer(night);
  if (whole) return 'done';
  return event.at === 'outlane' ? 'lane' : event.at;
}

/** The lamps that belong to a place, if it has any. */
function setOf(night: Night, at: Event['at']): boolean[] | undefined {
  if (at === 'lane') return night.lanes;
  if (at === 'boat') return night.boats;
  return at === 'signal' ? night.signals : undefined;
}

/** All of a set are lit: it pays, and starts again. */
function finish(night: Night, at: Event['at']): void {
  setOf(night, at)?.fill(false);
  if (at === 'lane') {
    night.tide = Math.min(TOP_TIDE, night.tide + 1);
    add(night, POINTS.tide);
    night.said = `The tide is in: everything counts ${night.tide} times.`;
  } else if (at === 'boat') {
    add(night, POINTS.fleet);
    night.said = 'All three boats are through.';
  } else {
    night.tug = true;
    add(night, POINTS.signals);
    night.said = 'The tug is ready again.';
  }
}

/** Takes the next call that has no answer yet, unless one is on the line. */
function takeCall(night: Night): Sound {
  const next = night.answered.indexOf(false);
  const call = CALLS[next];
  if (night.call !== undefined || !call) return 'light';
  night.call = next;
  night.left = call.takes;
  night.said = '';
  return 'call';
}

function answer(night: Night): Sound {
  const call = CALLS[night.call ?? 0];
  night.answered[night.call ?? 0] = true;
  night.call = undefined;
  night.left = 0;
  add(night, POINTS.call);
  night.said = `“${call?.says}”`;
  if (!night.answered.every(Boolean)) return 'done';
  night.answered.fill(false);
  night.extra += 1;
  add(night, POINTS.morning);
  night.said = 'Morning. Everyone is home, and you win a ball.';
  return 'morning';
}

/** The lamps of the four lanes move along with the flippers, so that an open one can be put under the ball. */
export function shiftLanes({ lanes }: Night, by: 1 | -1): void {
  const before = [...lanes];
  for (const i of lanes.keys()) lanes[i] = before[(i - by + lanes.length) % lanes.length] ?? false;
}
