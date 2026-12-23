import { crc32 } from 'node:zlib';

const text = (data: Buffer, from: number, length: number) =>
  data.toString('latin1', from, from + length);

/** Parts of a PNG that say how it looks or moves. Those that it cannot do without have a capital first letter. */
const PNG_KEPT =
  /^(?:[A-Z]|(?:tRNS|cHRM|gAMA|iCCP|sBIT|sRGB|cICP|mDCV|cLLI|bKGD|hIST|pHYs|acTL|fcTL|fdAT|iDOT)$)/;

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
export function turn(note: Buffer): Buffer | undefined {
  const way = orientation(note);
  if (way < 2 || way > 8) return undefined;
  return Buffer.concat([
    Buffer.from('MM\0*\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01\0', 'latin1'),
    Buffer.from([way, 0, 0, 0, 0, 0, 0]),
  ]);
}

/** Where the next marker stands: 0xff, then neither more filling nor a zero. A restart belongs to the scan it is in. */
function marker(data: Buffer, from: number, scan = false): number {
  for (let at = from; at + 1 < data.length; at++) {
    if (data[at] !== 0xff) continue;
    const next = data[at + 1] ?? 0;
    if (next !== 0 && next !== 0xff && !(scan && next >= 0xd0 && next <= 0xd7)) return at;
  }
  return data.length;
}

const segment = (code: number, body: Buffer) =>
  Buffer.concat([Buffer.from([0xff, code, 0, body.length + 2]), body]);

/** What is left of a part that programs may add. The start of each says whose it is. */
function added(code: number, part: Buffer): Buffer | undefined {
  // A small second picture can follow these fourteen bytes.
  if (code === 0xe0 && text(part, 4, 5) === 'JFIF\0')
    return part.length > 18
      ? segment(code, Buffer.concat([part.subarray(4, 16), Buffer.alloc(2)]))
      : part;
  if (code === 0xe2 && text(part, 4, 12) === 'ICC_PROFILE\0') return part;
  // How the colours are stored, in twelve bytes.
  if (code === 0xee && text(part, 4, 5) === 'Adobe')
    return part.length > 16 ? segment(code, part.subarray(4, 16)) : part;
  return undefined;
}

export function jpeg(data: Buffer): Buffer | undefined {
  const kept = [data.subarray(0, 2)];
  let [at, seen, turned] = [2, false, false];
  while (at < data.length) {
    const start = marker(data, at);
    const between = data.subarray(at, start);
    // Filling is harmless. Anything else between two parts is not of the picture.
    if (between.every((byte) => byte === 0xff)) kept.push(between);
    const code = data[start + 1];
    // The end of the picture. Phones put a second picture or a short film behind it.
    if (code === 0xd9) kept.push(data.subarray(start, start + 2));
    if (code === 0xd9 || code === undefined) break;
    const size = start + 4 > data.length ? 0 : data.readUInt16BE(start + 2);
    let end = start + 2 + size;
    if (code < 0xc0 || (code > 0xef && code !== 0xfe) || code === 0xd8 || size < 2)
      return undefined;
    if (end > data.length) return undefined;
    if (code === 0xda) {
      seen = true;
      end = marker(data, end, true);
    }
    const part = data.subarray(start, end);
    if (code === 0xe1 && text(part, 4, 5) === 'Exif\0') {
      const note = turned ? undefined : turn(part.subarray(4));
      if (note) kept.push(segment(code, Buffer.concat([Buffer.from('Exif\0\0'), note])));
      turned = true;
    } else if (code < 0xe0) kept.push(part);
    else kept.push(added(code, part) ?? Buffer.alloc(0));
    at = end;
  }
  return seen ? Buffer.concat(kept) : undefined;
}

export function png(data: Buffer): Buffer | undefined {
  const kept = [data.subarray(0, 8)];
  for (let at = 8; at + 12 <= data.length;) {
    const end = at + 12 + data.readUInt32BE(at);
    const name = text(data, at + 4, 4);
    if (end > data.length || !/^[A-Za-z]{4}$/.test(name)) return undefined;
    if (PNG_KEPT.test(name)) kept.push(data.subarray(at, end));
    const note = name === 'eXIf' ? turn(data.subarray(at + 8, end - 4)) : undefined;
    if (note) {
      const body = Buffer.concat([Buffer.from(name), note]);
      const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
      size.writeUInt32BE(note.length);
      sum.writeUInt32BE(crc32(body));
      kept.push(size, body, sum);
    }
    if (name === 'IEND') return Buffer.concat(kept);
    at = end;
  }
  // It has no end.
  return undefined;
}
