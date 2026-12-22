/** The instruments of scripts/tune.ts. Each gives one sample at a time, from its beginning. */
export const RATE = 44_100;

export interface Voice {
  /** How long it sounds. */
  readonly seconds: number;
  readonly next: () => number;
}

const TURN = 2 * Math.PI;
const hertz = (note: number) => 440 * 2 ** ((note - 69) / 12);

/** Noise from -1 to 1 that is the same in every run. */
let grain = 98;
const noise = () => {
  grain = (Math.imul(grain, 1664525) + 1013904223) >>> 0;
  return grain / 2 ** 31 - 1;
};

/** A filter that lets the low tones through. */
export function soft() {
  let kept = 0;
  return (value: number, cutoff: number) =>
    (kept += (1 - Math.exp((-TURN * cutoff) / RATE)) * (value - kept));
}

/** A saw wave with its corner rounded, so that no tones fold back into it. */
function saw(frequency: number, begin: number) {
  const step = frequency / RATE;
  let at = begin;
  return () => {
    at = (at + step) % 1;
    const [after, before] = [at / step, (at - 1) / step];
    const corner =
      after < 1 ? 2 * after - after ** 2 - 1 : before > -1 ? before ** 2 + 2 * before + 1 : 0;
    return 2 * at - 1 - corner;
  };
}

/** Counts the seconds for a voice, and ends it without a click. */
function voice(seconds: number, sample: (t: number) => number): Voice {
  let i = 0;
  return {
    seconds,
    next: () => {
      const t = i++ / RATE;
      return sample(t) * Math.min(1, Math.max(0, (seconds - t) / 0.02));
    },
  };
}

/** Three saws a little out of tune, far down behind a filter that opens and closes slowly. */
export function pad(note: number, seconds: number, cutoff: number): Voice {
  const saws = [-0.07, 0.02, 0.08].map((off, i) =>
    saw(hertz(note + off), (note * 0.37 + i * 0.29) % 1),
  );
  const [first, second] = [soft(), soft()];
  const [rise, fall] = [0.9, 1.9];
  return voice(seconds + fall, (t) => {
    const level = Math.min(1, t / rise) * Math.min(1, (seconds + fall - t) / fall);
    const open = cutoff * (1 + 0.3 * Math.sin(TURN * 0.11 * t + note));
    const sum = saws.reduce((total, next) => total + next(), 0) / 3;
    return second(first(sum, open), open * 1.4) * level ** 1.5;
  });
}

/** An electric piano: a tone that bends another one less and less, with a little of the hammer. */
export function keys(note: number, seconds: number): Voice {
  const frequency = hertz(note);
  return voice(seconds, (t) => {
    const fade = Math.exp(-t * (1.6 + frequency / 500));
    const bend = 1.6 * Math.exp(-t * 4) + 0.35;
    const tine = 0.2 * Math.exp(-t * 18) * Math.sin(TURN * frequency * 7 * t);
    const tone = Math.sin(TURN * frequency * t + bend * Math.sin(TURN * frequency * t));
    return (tone + tine) * fade * Math.min(1, t / 0.004);
  });
}

/** A round bass with just enough above it to be heard on a phone. */
export function low(note: number, seconds: number): Voice {
  const frequency = hertz(note);
  const fall = 0.12 + seconds / 4;
  return voice(seconds + fall, (t) => {
    const held = Math.exp((-t * 1.1) / Math.max(1, seconds));
    const level = Math.min(1, t / 0.012, (seconds + fall - t) / fall) * held;
    const turn = TURN * frequency * t;
    const warm = Math.exp(-t * 6);
    return (
      level * (Math.sin(turn) + (0.22 + 0.2 * warm) * Math.sin(2 * turn) + 0.1 * Math.sin(3 * turn))
    );
  });
}

/** The melody: a flute-like tone that starts straight and then moves a little. */
export function lead(note: number, seconds: number): Voice {
  const frequency = hertz(note);
  const breath = soft();
  let turn = 0;
  return voice(seconds + 0.35, (t) => {
    const move = 0.0045 * Math.min(1, Math.max(0, (t - 0.28) / 0.5)) * Math.sin(TURN * 4.7 * t);
    turn += (TURN * frequency * (1 + move)) / RATE;
    const level =
      Math.min(1, t / 0.05) *
      Math.min(1, Math.max(0, seconds + 0.35 - t) / 0.35) ** 2 *
      (0.75 + 0.25 * Math.exp(-t * 3));
    const tone = Math.sin(turn) + 0.24 * Math.sin(2 * turn) + 0.13 * Math.sin(3 * turn);
    return level * (tone + 0.35 * breath(noise(), 2400) * Math.exp(-t * 9));
  });
}

/** A drum whose tone falls from one pitch to another, with some noise in it. */
export function drum(from: number, to: number, seconds: number, rough: number): Voice {
  const filter = soft();
  let turn = 0;
  return voice(seconds, (t) => {
    turn += (TURN * (to + (from - to) * Math.exp(-t * 32))) / RATE;
    const fade = Math.exp((-t * 5) / seconds) * Math.min(1, t / 0.002);
    return fade * ((1 - rough) * Math.sin(turn) + rough * 1.6 * filter(noise(), 5200));
  });
}

/** A brush of a cymbal: only the top of the noise. */
export function hat(seconds: number): Voice {
  const filter = soft();
  return voice(seconds + 0.02, (t) => {
    const value = noise();
    return (value - filter(value, 6500)) * Math.exp((-t * 4) / seconds) * Math.min(1, t / 0.002);
  });
}

/** A small bell some way off. Its tones are not multiples of one another, as in a real one. */
export function bell(note: number): Voice {
  const frequency = hertz(note);
  return voice(4.5, (t) =>
    [
      [0.5, 0.5, 0.7],
      [1, 1, 1],
      [1.19, 0.5, 1.4],
      [1.5, 0.35, 1.9],
      [2, 0.4, 2.4],
      [2.66, 0.22, 3.6],
    ].reduce(
      (sum, [ratio, level, fade]) =>
        sum + level! * Math.exp(-t * fade!) * Math.sin(TURN * frequency * ratio! * t),
      0,
    ),
  );
}

/** Water: noise that swells and falls away, about every seven seconds. */
export function waves(seconds: number): Voice {
  const [first, second] = [soft(), soft()];
  return voice(seconds, (t) => {
    const swell = (0.5 - 0.5 * Math.cos((TURN * t) / 7.1)) ** 2;
    const whole = Math.sin((Math.PI * t) / seconds) ** 0.6;
    const value = second(first(noise(), 300 + 1500 * swell), 2600);
    return value * (0.25 + swell) * whole * 2;
  });
}
