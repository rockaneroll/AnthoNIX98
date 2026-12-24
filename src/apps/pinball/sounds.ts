import type { Sound } from './rules.ts';

type Note = readonly [
  shape: OscillatorType,
  /** From this pitch to that one. */
  from: number,
  to: number,
  /** Seconds from the start, and how long it lasts. */
  at: number,
  length: number,
  loudness: number,
];

const bell = (pitch: number, at = 0, length = 0.35): Note => [
  'triangle',
  pitch,
  pitch,
  at,
  length,
  0.1,
];
const tune = (...pitches: number[]) => pitches.map((pitch, i) => bell(pitch, i * 0.09, 0.4));

/** Every sound is made on the spot from a few plain tones, so there is no file to load and nobody else's to ask for. */
const SOUNDS: Readonly<Record<Sound, readonly Note[]>> = {
  flip: [['square', 130, 60, 0, 0.05, 0.05]],
  launch: [['sawtooth', 90, 420, 0, 0.28, 0.05]],
  buoy: [bell(660, 0, 0.5), bell(990, 0, 0.3)],
  sling: [['square', 240, 110, 0, 0.07, 0.05]],
  lane: [bell(880, 0, 0.2)],
  boat: [
    ['sawtooth', 110, 104, 0, 0.4, 0.06],
    ['sawtooth', 139, 131, 0, 0.4, 0.05],
  ],
  signal: [bell(1175, 0, 0.12), bell(1175, 0.14, 0.12)],
  wheel: [['square', 520, 520, 0, 0.025, 0.03]],
  light: [bell(523, 0, 0.5), bell(784, 0.1, 0.5)],
  call: [bell(740, 0, 0.12), bell(740, 0.16, 0.12), bell(988, 0.32, 0.3)],
  done: tune(523, 659, 784, 1047),
  morning: tune(392, 494, 587, 784, 988, 1175, 1568),
  back: [['sine', 260, 620, 0, 0.25, 0.1]],
  drain: [['triangle', 330, 82, 0, 0.7, 0.1]],
  tilt: [['square', 80, 70, 0, 0.6, 0.06]],
};

export interface Speaker {
  /** Has to be called while a press is handled: a browser lets nothing be heard before that. */
  wake(): void;
  play(sound: Sound): void;
}

export function createSpeaker(silent: () => boolean, signal: AbortSignal): Speaker {
  let audio: AudioContext | undefined;
  signal.addEventListener('abort', () => void audio?.close(), { once: true });
  return {
    wake() {
      if (silent()) return;
      try {
        audio ??= new AudioContext();
        if (audio.state !== 'running') void audio.resume();
      } catch {
        // Sound is an extra; a browser without it still plays the game.
      }
    },
    play(sound) {
      if (silent() || audio?.state !== 'running') return;
      for (const [type, from, to, after, length, loudness] of SOUNDS[sound]) {
        const at = audio.currentTime + after;
        const tone = new OscillatorNode(audio, { type, frequency: from });
        tone.frequency.setValueAtTime(from, at);
        tone.frequency.exponentialRampToValueAtTime(to, at + length);
        const level = new GainNode(audio, { gain: 0 });
        level.gain.setValueAtTime(loudness, at);
        level.gain.exponentialRampToValueAtTime(0.0001, at + length);
        tone.connect(level).connect(audio.destination);
        tone.start(at);
        tone.stop(at + length);
      }
    },
  };
}
