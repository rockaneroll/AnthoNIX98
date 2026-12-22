/** What scripts/tune.ts puts around its instruments: an echo, a room, and the tape it is all recorded on. */
import { RATE, soft } from './voices.ts';

/** Repeats what was sent to it, softer and duller each time, from one side to the other. */
export function createEcho(
  sent: Float64Array,
  left: Float64Array,
  right: Float64Array,
  room: Float64Array,
  seconds: number,
): void {
  const wait = Math.round(seconds * RATE);
  const lines = [new Float64Array(wait), new Float64Array(wait)] as const;
  const filters = [soft(), soft()] as const;
  for (let i = 0; i < sent.length; i++) {
    const at = i % wait;
    const [a, b] = [lines[0][at]!, lines[1][at]!];
    lines[0][at] = filters[0](sent[i]! + b * 0.38, 3600);
    lines[1][at] = filters[1](a * 0.8, 3600);
    left[i]! += a * 0.8;
    right[i]! += b * 0.8;
    room[i]! += (a + b) * 0.2;
  }
}

/** Eight echoes of different lengths that feed one another, which together sound like a room. */
export function createRoom(sent: Float64Array, left: Float64Array, right: Float64Array): void {
  const lengths = [1433, 1601, 1867, 2053, 2251, 2399, 2617, 2797].map((n) => Math.round(n * 1.6));
  const lines = lengths.map((n) => new Float64Array(n));
  const dull = lengths.map(() => soft());
  const ends = new Float64Array(8);
  // Each line loses as much as makes the room quiet after 2.6 seconds.
  const keep = lengths.map((n) => 10 ** ((-3 * n) / (2.6 * RATE)));
  const thin = soft();
  for (let i = 0; i < sent.length; i++) {
    let sum = 0;
    for (let n = 0; n < 8; n++) {
      ends[n] = dull[n]!(lines[n]![i % lengths[n]!]!, 3800) * keep[n]!;
      sum += ends[n]!;
    }
    // Nothing low goes in: it would only make the sound muddy.
    const value = sent[i]! - thin(sent[i]!, 180);
    for (let n = 0; n < 8; n++)
      lines[n]![i % lengths[n]!] = value * (n % 2 ? 1 : -1) * 0.5 + ends[n]! - sum / 4;
    left[i]! += 0.5 * (ends[0]! + ends[2]! + ends[4]! - ends[6]!);
    right[i]! += 0.5 * (ends[1]! + ends[3]! - ends[5]! + ends[7]!);
  }
}

/**
 * The tape: its speed is never quite even, it rounds off what is loud, dulls the top and hisses a little. Gives both
 * sides as 16-bit samples, one after the other.
 */
export function tape(left: Float64Array, right: Float64Array, chance: () => number): Buffer {
  const sound = Buffer.alloc(left.length * 4);
  const length = left.length;
  [left, right].forEach((side, n) => {
    const [dull, hiss] = [soft(), soft()];
    for (let i = 0; i < length; i++) {
      const t = i / RATE;
      const late =
        90 + 34 * Math.sin(2 * Math.PI * 0.47 * t) + 1.6 * Math.sin(2 * Math.PI * 6.3 * t);
      const from = Math.max(0, i - late);
      const whole = Math.floor(from);
      const value = side[whole]! + (from - whole) * ((side[whole + 1] ?? 0) - side[whole]!);
      const ends = Math.min(1, t / 0.4, Math.max(0, length / RATE - t) / 2.5);
      const grain = hiss(2 * chance() - 1, 7000) * 0.0022;
      const round = Math.tanh(1.7 * (dull(value, 12_000) + grain)) * 0.86;
      sound.writeInt16LE(Math.round(round * ends * 32_000), i * 4 + n * 2);
    }
  });
  return sound;
}
