import { turn } from './notes-pictures.ts';

const text = (data: Buffer, from: number, length: number) =>
  data.toString('latin1', from, from + length);

const RIFF_KEPT = ['VP8 ', 'VP8L', 'VP8X', 'ANIM', 'ANMF', 'ALPH', 'ICCP', 'fmt ', 'fact', 'data'];

function named(name: string, body: Buffer): Buffer {
  const head = Buffer.from(`${name}size`);
  head.writeUInt32LE(body.length, 4);
  return Buffer.concat([head, body]);
}

/** WAV, and WebP too: named parts, each filled up to an even length. */
export function riff(data: Buffer): Buffer | undefined {
  const sound = text(data, 8, 4) === 'WAVE';
  const stop = sound ? data.length : 8 + data.readUInt32LE(4);
  if (stop > data.length) return undefined;
  const isName = (at: number) => at >= stop || /^[ -~]{4}$/.test(text(data, at, 4));
  const kept: Buffer[] = [];
  let [seen, turned] = [false, 0];
  for (let at = 12; at < stop;) {
    const name = text(data, at, 4);
    const size = at + 8 > stop ? Infinity : data.readUInt32LE(at + 4);
    // A recorder that was stopped, or did not know the length yet, says none or too much: all the rest is sound.
    const open = name === 'data' && (size === 0 || at + 8 + size > stop);
    let end = open ? stop : at + 8 + size;
    if (!isName(at) || end > stop) {
      // Behind the sound a WAV may hold anything, and it is not heard.
      if (sound && seen) break;
      return undefined;
    }
    // Some programs forget the filling.
    if ((end - at) % 2 && end < stop && !(isName(end) && !isName(end + 1))) end++;
    if (RIFF_KEPT.includes(name)) kept.push(data.subarray(at, end));
    if (/^(?:data|VP8[ L]|ANMF)$/.test(name)) seen = true;
    const note = name === 'EXIF' ? turn(data.subarray(at + 8, end)) : undefined;
    if (note) {
      kept.push(named(name, note));
      turned = 0x08;
    }
    at = end;
  }
  if (!seen) return undefined;
  const body = Buffer.concat(kept);
  if (body.equals(data.subarray(12))) return data;
  // The head of a WebP file says which notes follow.
  if (text(body, 0, 4) === 'VP8X') body[8] = ((body[8] ?? 0) & ~0x0c) | turned;
  return named('RIFF', Buffer.concat([data.subarray(8, 12), body]));
}

const TAG = /ID3|TAG|APETAGEX|LYRICSBEGIN/;
const isTag = (data: Buffer, at: number) => text(data, at, 11).search(TAG) === 0;
const KBIT = {
  new: [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  old: [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};

/** The length of the piece of sound that starts here, or 0 when none does. */
function frame(data: Buffer, at: number): number {
  const [sync = 0, kind = 0, rates = 0] = data.subarray(at, at + 3);
  const version = (kind >> 3) & 3;
  // Three bits more of the start, and the third layer, which is the 3 in MP3.
  if (sync !== 0xff || kind < 0xe0 || version === 1 || ((kind >> 1) & 3) !== 1) return 0;
  const hertz = [44100, 48000, 32000][(rates >> 2) & 3];
  const kbit = KBIT[version === 3 ? 'new' : 'old'][rates >> 4];
  if (!hertz || !kbit) return 0;
  const [bytes, slower] = version === 3 ? [144_000, 1] : [72_000, version === 2 ? 2 : 4];
  return Math.floor((bytes * kbit) / (hertz / slower)) + ((rates >> 1) & 1);
}

/** Where the sound goes on from here: a piece that another one, a tag or the end follows. */
function resume(data: Buffer, from: number): number {
  for (let at = from; at < data.length; at++) {
    if (data[at] !== 0xff) continue;
    const next = at + frame(data, at);
    if (next === at || next > data.length) continue;
    if (next === data.length || frame(data, next) || isTag(data, next)) return at;
  }
  return -1;
}

/** Tags stand before the sound, behind it, and where two songs were joined. A player skips them all. */
export function mp3(data: Buffer): Buffer | undefined {
  let from = 0;
  while (text(data, from, 3) === 'ID3') {
    const sizes = [...data.subarray(from + 6, from + 10)];
    if (sizes.length < 4 || sizes.some((byte) => byte > 127)) return undefined;
    from += 10 + sizes.reduce((sum, byte) => sum * 128 + byte, 0);
    if (text(data, from, 3) === '3DI') from += 10;
  }
  const kept: Buffer[] = [];
  let at = resume(data, from);
  while (at >= 0) {
    const start = at;
    let last = at;
    for (let size = frame(data, at); size; size = frame(data, at)) [last, at] = [at, at + size];
    if (at !== data.length && !isTag(data, at)) {
      // The last piece may have been cut short, and a tag may stand in what it lacks.
      const tag = text(data, last, at - last).search(TAG);
      at = tag < 0 ? Math.min(at, data.length) : last + tag;
    }
    kept.push(data.subarray(start, at));
    const next = resume(data, at);
    // What is damaged in the middle stays as it is.
    if (next > at && !isTag(data, at)) kept.push(data.subarray(at, next));
    at = next;
  }
  return kept.length ? Buffer.concat(kept) : undefined;
}
