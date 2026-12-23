import { crc32 } from 'node:zlib';

/**
 * Pictures and songs can carry notes that nobody sees: where a photo was taken, the camera, a name, an address in a
 * comment. This takes them out and leaves what is seen and heard as it is. It knows JPEG, PNG, WebP, WAV and MP3.
 */
const PNG = '\x89PNG\r\n\x1a\n';
const PNG_KEPT =
  'IHDR PLTE IDAT IEND tRNS cHRM gAMA iCCP sBIT sRGB cICP mDCV cLLI bKGD hIST pHYs sPLT acTL fcTL fdAT iDOT';
const RIFF_KEPT = ['VP8 ', 'VP8L', 'VP8X', 'ANIM', 'ANMF', 'ALPH', 'ICCP', 'fmt ', 'fact', 'data'];

const text = (data: Buffer, from: number, length: number) =>
  data.toString('latin1', from, from + length);

/** Which way up a picture is, from 1 to 8. It stands among the notes, and browsers turn the picture by it. */
function orientation(note: Buffer): number {
  const tiff = text(note, 0, 5) === 'Exif\0' ? note.subarray(6) : note;
  if (tiff.length < 14) return 1;
  const little = text(tiff, 0, 2) === 'II';
  const short = (at: number) => (little ? tiff.readUInt16LE(at) : tiff.readUInt16BE(at));
  const first = little ? tiff.readUInt32LE(4) : tiff.readUInt32BE(4);
  if (first + 2 > tiff.length) return 1;
  for (
    let at = first + 2, left = short(first);
    left > 0 && at + 12 <= tiff.length;
    left--, at += 12
  )
    if (short(at) === 0x0112) return short(at + 8);
  return 1;
}

/** The smallest note there is, which says only which way up. Nothing for a picture that needs no turning. */
function turn(note: Buffer): Buffer | undefined {
  const way = orientation(note);
  if (way < 2 || way > 8) return undefined;
  return Buffer.concat([
    Buffer.from('MM\0*\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01\0', 'latin1'),
    Buffer.from([way, 0, 0, 0, 0, 0, 0]),
  ]);
}

function number32(value: number, little = false): Buffer {
  const four = Buffer.alloc(4);
  if (little) four.writeUInt32LE(value);
  else four.writeUInt32BE(value);
  return four;
}

function jpeg(data: Buffer): Buffer {
  const kept = [data.subarray(0, 2)];
  let turned = false;
  let at = 2;
  while (at + 4 <= data.length) {
    const marker = data[at + 1] ?? 0;
    let end = marker === 0xff ? at + 1 : at + 2 + data.readUInt16BE(at + 2);
    // The end of the picture. Phones put a second picture or a short film behind it.
    if (marker === 0xd9) break;
    if (marker === 0xda)
      while (
        end + 1 < data.length &&
        !(data[end] === 0xff && /[^\0\xd0-\xd7]/.test(text(data, end + 1, 1)))
      )
        end++;
    const part = data.subarray(at, end);
    const name = text(part, 4, 11);
    if (marker === 0xe1 && name.startsWith('Exif\0')) {
      const note = turned ? undefined : turn(part.subarray(4));
      if (note) kept.push(Buffer.from([0xff, 0xe1, 0, 34]), Buffer.from('Exif\0\0'), note);
      turned = true;
    } else if ((marker < 0xe0 || marker > 0xef) && marker !== 0xfe) kept.push(part);
    else if (/^(JFIF|ICC_PROFILE|Adobe)/.test(name)) kept.push(part);
    at = end;
  }
  return Buffer.concat([...kept, data.subarray(at, at + 2)]);
}

function png(data: Buffer): Buffer {
  const kept = [data.subarray(0, 8)];
  for (let at = 8; at + 8 <= data.length;) {
    const end = at + 12 + data.readUInt32BE(at);
    const name = text(data, at + 4, 4);
    if (PNG_KEPT.includes(name)) kept.push(data.subarray(at, end));
    const note = name === 'eXIf' ? turn(data.subarray(at + 8, end - 4)) : undefined;
    if (note) {
      const body = Buffer.concat([Buffer.from(name), note]);
      kept.push(number32(note.length), body, number32(crc32(body)));
    }
    if (name === 'IEND') break;
    at = end;
  }
  return Buffer.concat(kept);
}

/** WebP and WAV: named parts, each padded to an even length. */
function riff(data: Buffer): Buffer {
  const kept = [data.subarray(8, 12)];
  let turned = 0;
  for (let at = 12; at + 8 <= data.length;) {
    const size = data.readUInt32LE(at + 4);
    const end = at + 8 + size + (size % 2);
    const name = text(data, at, 4);
    if (RIFF_KEPT.includes(name)) kept.push(Buffer.from(data.subarray(at, end)));
    const note = name === 'EXIF' ? turn(data.subarray(at + 8, end)) : undefined;
    if (note) {
      kept.push(Buffer.concat([Buffer.from(name), number32(note.length, true), note]));
      turned = 0x08;
    }
    at = end;
  }
  // The head of a WebP file says which notes follow.
  for (const part of kept)
    if (text(part, 0, 4) === 'VP8X') part[8] = ((part[8] ?? 0) & ~0x0c) | turned;
  const body = Buffer.concat(kept);
  return Buffer.concat([Buffer.from('RIFF'), number32(body.length, true), body]);
}

function mp3(data: Buffer): Buffer {
  let [from, to] = [0, data.length];
  while (text(data, from, 3) === 'ID3') {
    const size = [6, 7, 8, 9].reduce((sum, at) => sum * 128 + (data[from + at] ?? 0), 0);
    from += 10 + size + ((data[from + 5] ?? 0) & 0x10 ? 10 : 0);
  }
  if (text(data, to - 128, 3) === 'TAG') to -= 128;
  if (to >= 32 && text(data, to - 32, 8) === 'APETAGEX')
    to -= data.readUInt32LE(to - 20) + (data.readUInt32LE(to - 12) >>> 31 ? 32 : 0);
  return data.subarray(from, Math.max(from, to));
}

/** The file without its notes, or nothing when this kind of file is not known here. */
export function withoutNotes(bytes: Uint8Array): Buffer | undefined {
  const data = Buffer.from(bytes);
  if (text(data, 0, 3) === '\xff\xd8\xff') return jpeg(data);
  if (text(data, 0, 8) === PNG) return png(data);
  if (text(data, 0, 4) === 'RIFF' && /WEBP|WAVE/.test(text(data, 8, 4))) return riff(data);
  if (text(data, 0, 3) === 'ID3' || /^\xff[\xe2-\xff]/.test(text(data, 0, 2))) return mp3(data);
  return undefined;
}

export const carriesNotes = (data: Uint8Array) =>
  withoutNotes(data)?.equals(Buffer.from(data)) === false;
