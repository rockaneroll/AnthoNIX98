/**
 * The tune the music window plays until you put your own songs in: written for this project and made here, sample by
 * sample, with no recording in it. Run it with: npm run tune. It needs lame (https://lame.sourceforge.io) to pack the
 * sound as an MP3, which every browser plays. The same script always makes the same sound.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createEcho, createRoom, tape } from './lib/room.ts';
import { bell, drum, hat, keys, lead, low, pad, RATE, waves, type Voice } from './lib/voices.ts';

const BEAT = 60 / 76;
const BAR = 4 * BEAT;
const BARS = 34;
const samples = Math.ceil((BARS * BAR + 3) * RATE);

/** Bass note and the notes above it, as MIDI numbers: eight bars in F major that lead back to their start. */
const ROUND = [
  { bass: 34, notes: [57, 60, 62, 65] },
  { bass: 33, notes: [55, 60, 64, 67] },
  { bass: 38, notes: [53, 57, 60, 64] },
  { bass: 36, notes: [57, 60, 64, 67] },
  { bass: 31, notes: [58, 62, 65, 69] },
  { bass: 33, notes: [57, 60, 64, 67] },
  { bass: 34, notes: [57, 60, 62, 65] },
  { bass: 36, notes: [58, 62, 65, 67] },
] as const;
const HOME = { bass: 41, notes: [57, 60, 64, 67] } as const;

/** Four bars alone, eight with keys and bass, twice eight with the melody, four that leave, and the last chord. */
const chordAt = (bar: number) => {
  if (bar >= 32) return HOME;
  if (bar === 31) return ROUND[7]!;
  return ROUND[(bar + 4) % 8]!;
};

/** Each melody as [note, beats], from its first bar on. */
const FIRST = [
  ...[69, 1.5, 72, 0.5, 74, 2, 72, 1, 69, 1, 67, 2],
  ...[0, 0.5, 65, 0.5, 69, 1, 76, 2, 74, 1, 72, 3],
  ...[70, 1.5, 69, 0.5, 74, 2, 72, 1, 69, 1, 64, 2],
  ...[65, 1, 69, 1, 72, 1, 74, 1, 67, 4],
];
const SECOND = [
  ...[74, 1.5, 77, 0.5, 72, 2, 72, 1, 76, 1, 79, 2],
  ...[77, 1, 76, 0.5, 74, 0.5, 69, 2, 72, 1.5, 74, 0.5, 76, 2],
  ...[74, 1.5, 70, 0.5, 69, 2, 72, 1, 74, 1, 76, 2],
  ...[77, 1, 74, 1, 72, 1, 69, 1, 67, 2, 69, 1, 72, 1],
];
const LAST = [
  ...[69, 1.5, 72, 0.5, 74, 2, 72, 1, 69, 1, 67, 2],
  ...[65, 1, 69, 1, 72, 2, 74, 1, 72, 1, 67, 2, 69, 6],
];

/** A number from 0 to 1 that is the same in every run. */
let seed = 1998;
const chance = () => {
  seed = (Math.imul(seed ^ (seed >>> 15), 2246822519) + 0x9e3779b9) >>> 0;
  return ((seed ^ (seed >>> 13)) >>> 0) / 2 ** 32;
};

const left = new Float64Array(samples);
const right = new Float64Array(samples);
const wet = new Float64Array(samples);
const echoed = new Float64Array(samples);

interface Place {
  /** Seconds from the start. */
  readonly at: number;
  readonly level: number;
  /** -1 is left, 1 is right. */
  readonly pan?: number;
  readonly room?: number;
  readonly echo?: number;
}
function put(voice: Voice, { at, level, pan = 0, room = 0.2, echo = 0 }: Place) {
  const from = Math.round(at * RATE);
  const [l, r] = [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];
  const length = Math.min(Math.round(voice.seconds * RATE), samples - from);
  for (let i = 0; i < length; i++) {
    const value = voice.next() * level;
    left[from + i]! += value * l;
    right[from + i]! += value * r;
    wet[from + i]! += value * room;
    echoed[from + i]! += value * echo;
  }
}

/** The start of a step of an eighth, the second of each pair a little late. */
const eighth = (bar: number, step: number) =>
  bar * BAR + (step + (step % 2 ? 0.12 : 0)) * (BEAT / 2) + (chance() - 0.5) * 0.008;

function play(melody: readonly number[], bar: number, level: number) {
  let beat = 0;
  for (let i = 0; i < melody.length; i += 2) {
    const [note, beats] = [melody[i]!, melody[i + 1]!];
    if (note)
      put(lead(note, beats * BEAT), {
        ...{ at: bar * BAR + beat * BEAT + 0.01 * chance(), level: level * (0.9 + 0.2 * chance()) },
        ...{ pan: 0.08, room: 0.35, echo: 0.4 },
      });
    beat += beats;
  }
}

for (let bar = 0; bar < BARS; bar++) {
  const { bass, notes } = chordAt(bar);
  const [quiet, end] = [bar < 4 || bar >= 28, bar >= 32];
  if (bar <= 32)
    notes.forEach((note, i) =>
      put(pad(note, (end ? 2 : 1) * BAR, bar < 4 ? 620 : 850 + (bar >= 20 && bar < 28 ? 400 : 0)), {
        ...{
          at: bar * BAR,
          level: bar === 0 ? 0.07 : 0.085,
          pan: (i % 2 ? 1 : -1) * (0.85 - i * 0.12),
          room: 0.6,
        },
      }),
    );

  // The keys: a few notes at first, then a line of eighths that goes up and comes back.
  const line = [0, 2, 1, 3, 2, 4, 3, 1].map((n) => (n === 4 ? notes[0]! + 12 : notes[n]!));
  if (!end)
    line.forEach((note, step) => {
      if (quiet && ![0, 3, 5].includes(step)) return;
      const loud = (step % 4 === 0 ? 1 : 0.7) * (0.85 + 0.3 * chance());
      put(keys(note + (bar >= 20 && bar < 28 ? 12 : 0), 1.7), {
        ...{ at: eighth(bar, step), level: loud * (bar < 12 ? 0.15 : 0.1) },
        ...{ pan: Math.sin(bar * 1.3 + step * 0.8) * 0.65, room: 0.3, echo: 0.22 },
      });
    });
  if (bar === 32)
    [57, 64, 67, 72].forEach((note, i) =>
      put(keys(note, 5), { at: bar * BAR + i * 0.09, level: 0.09, pan: i * 0.2 - 0.3, room: 0.5 }),
    );

  if (bar >= 4 && bar !== 33) {
    put(low(bass, end ? 6 : 1.4 * BEAT), { at: bar * BAR, level: end ? 0.2 : 0.22, room: 0.03 });
    if (!quiet) {
      put(low(bass, 0.9 * BEAT), { at: eighth(bar, 3), level: 0.16, room: 0.03 });
      put(low(bass + (bar % 2 ? 7 : 12), 0.8 * BEAT), {
        at: eighth(bar, 6),
        level: 0.12,
        room: 0.03,
      });
    }
  }

  if (bar >= 8 && bar < 28) {
    for (const step of bar % 4 === 3 ? [0, 5, 7] : [0, 5])
      put(drum(112, 46, 0.34, 0), { at: eighth(bar, step), level: step ? 0.24 : 0.34, room: 0.04 });
    if (bar >= 12)
      for (const step of [2, 6])
        put(drum(205, 170, 0.16, 0.5), {
          at: eighth(bar, step),
          level: 0.17,
          room: 0.35,
          pan: -0.15,
        });
    for (let step = 0; step < 8; step++)
      put(hat(step === 7 && bar % 2 ? 0.16 : 0.045), {
        ...{ at: eighth(bar, step), level: (step % 2 ? 0.12 : 0.07) * (0.8 + 0.4 * chance()) },
        ...{ pan: 0.3, room: 0.12 },
      });
  }
}
play(FIRST, 12, 0.17);
play(SECOND, 20, 0.155);
play(LAST, 28, 0.15);

// The harbour: water at both ends, and a bell on a buoy.
put(waves(6 * BAR), { at: 0, level: 0.05, pan: -0.2, room: 0.2 });
put(waves(6 * BAR), { at: 28 * BAR, level: 0.05, pan: 0.2, room: 0.2 });
for (const [bar, beat, level] of [
  [0, 1, 0.05],
  [1, 3.4, 0.03],
  [3, 0.6, 0.035],
  [32, 2.2, 0.04],
  [33, 1.7, 0.025],
] as const)
  put(bell(77), { at: bar * BAR + beat * BEAT, level, pan: 0.55, room: 0.9 });

createEcho(echoed, left, right, wet, 0.75 * BEAT);
createRoom(wet, left, right);
const sound = tape(left, right, chance);

const out = process.argv[2] ?? 'public/music/left-in-the-drive.mp3';
mkdirSync(dirname(out), { recursive: true });
const pack = spawnSync(
  'lame',
  [
    ...['-r', '-s', '44.1', '--bitwidth', '16', '--signed', '--little-endian', '-m', 'j'],
    ...['--quiet', '-t', '-b', '112', '-q', '0', '-', out],
  ],
  { input: sound },
);
if (pack.error || pack.status !== 0) {
  console.error(`lame did not make the file: ${pack.error?.message ?? pack.stderr.toString()}`);
  process.exitCode = 1;
} else console.log(`${out}  ${Math.round(samples / RATE)} seconds`);
