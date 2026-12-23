import { crc32 } from 'node:zlib';

// Small pictures and songs put together here, so no test needs a real one with a real place in it.

/** What nobody should learn from a file. */
export const PLACE = 'Quay 4, taken at home';

export const bytes = (...parts: (string | number[] | Buffer)[]) =>
  Buffer.concat(
    parts.map((part) =>
      typeof part === 'string' ? Buffer.from(part, 'latin1') : Buffer.from(part),
    ),
  );

/** All that is left of a photo's notes: which way up. */
export const upright = (way: number) =>
  bytes('MM\0*\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01\0', [way, 0, 0, 0, 0, 0, 0]);

// JPEG
export const segment = (marker: number, ...body: (string | number[] | Buffer)[]) => {
  const inside = bytes(...body);
  const size = inside.length + 2;
  return bytes([0xff, marker, size >> 8, size & 255], inside);
};
/** What a phone writes: which way up, then the rest. In either order of bytes. */
export const exif = (way: number, little = false) =>
  segment(
    0xe1,
    little
      ? bytes('Exif\0\0II*\0\x08\0\0\0\x01\0\x12\x01\x03\0\x01\0\0\0', [way, 0, 0, 0], PLACE)
      : bytes('Exif\0\0MM\0*\0\0\0\x08\0\x01\x01\x12\0\x03\0\0\0\x01\0', [way, 0, 0], PLACE),
  );
export const START = [0xff, 0xd8];
export const END = [0xff, 0xd9];
export const JFIF = segment(0xe0, 'JFIF\0\x01\x01\0\0\x01\0\x01\0\0');
const COLOURS = segment(0xe2, 'ICC_PROFILE\0\x01\x01colours');
/** Two scans, with a byte that only looks like a marker and a restart inside. */
export const SEEN = bytes(
  segment(0xdb, 'table'),
  segment(0xda, 'scan'),
  [1, 2, 0xff, 0, 3, 0xff, 0xd0, 4],
  segment(0xda, 'scan'),
  [5, 6],
);
export const jpeg = (...notes: Buffer[]) => bytes(START, JFIF, ...notes, COLOURS, SEEN, END);

// PNG
export const chunk = (name: string, ...body: (string | Buffer)[]) => {
  const inside = bytes(name, ...body);
  const [size, sum] = [Buffer.alloc(4), Buffer.alloc(4)];
  size.writeUInt32BE(inside.length - 4);
  sum.writeUInt32BE(crc32(inside));
  return bytes(size, inside, sum);
};
export const png = (...notes: Buffer[]) =>
  bytes(
    '\x89PNG\r\n\x1a\n',
    chunk('IHDR', 'size'),
    ...notes,
    chunk('IDAT', 'seen'),
    chunk('IEND', ''),
  );

// WAV and WebP
export const part = (name: string, body: string | Buffer, size = body.length) => {
  const said = Buffer.alloc(4);
  said.writeUInt32LE(size);
  return bytes(name, said, body, body.length % 2 ? '\0' : '');
};
export const riff = (kind: string, ...parts: Buffer[]) =>
  part('RIFF', bytes(kind, ...parts)) as Buffer;

// MP3
/** Three pieces of sound, each of the length that its first four bytes say. */
export const SOUND = bytes(
  ...Array.from({ length: 3 }, () => bytes([0xff, 0xfb, 0x90, 0], Buffer.alloc(413, 'heard '))),
);
export const oldTag = (artist = PLACE) =>
  bytes('TAG', 'Slow Glaze'.padEnd(30, '\0'), artist.padEnd(92, '\0'), [0, 0, 0]);
/** The size stands in seven bits of each byte. */
export const newTag = (version: number, body: Buffer, flags = 0) =>
  bytes('ID3', [version, 0, flags, 0, 0, body.length >> 7, body.length & 127], body);
export const apeTag = (...items: [string, string][]) => {
  const inside = items.map(([name, value]) => {
    const size = Buffer.alloc(8);
    size.writeUInt32LE(Buffer.byteLength(value));
    return bytes(size, name, [0], Buffer.from(value));
  });
  return bytes(...inside, 'APETAGEX', Buffer.alloc(24));
};
