/**
 * Whom the notes of a song name: its artist, title and copyright. They are read out before they are taken out, because
 * after that nothing in the file tells whose song it is. For MP3 and WAV.
 */
export function credits(bytes: Uint8Array): string[] {
  const data = Buffer.from(bytes);
  const head = data.toString('latin1', 0, 12);
  const said = /^RIFF[^]{4}WAVE/.test(head)
    ? ['IART', 'INAM', 'ICOP'].map((name) => item(data, data.indexOf(name) + 4, 0))
    : /^(?:ID3|APETAGEX|\xff[\xe2-\xff])/.test(head)
      ? [...first(data), ...last(data)]
      : [];
  const names = said.map((name) =>
    name
      .replace(/\p{C}+/gu, ' ')
      .trim()
      .slice(0, 100),
  );
  // The oldest kind of tag cuts a name off after thirty letters.
  return names.filter(
    (name, at) =>
      name &&
      names.indexOf(name) === at &&
      !names.some((other) => other !== name && other.startsWith(name)),
  );
}

/** Letters of which nobody says how they are written. */
function letters(data: Buffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(data);
  } catch {
    return new TextDecoder('latin1').decode(data);
  }
}

/** A text whose size stands at this place, and which starts some bytes after that. */
function item(data: Buffer, at: number, after: number): string {
  if (at < 4 || at + 4 > data.length) return '';
  const start = at + 4 + after;
  return letters(data.subarray(start, start + data.readUInt32LE(at)));
}

const WRITTEN = ['latin1', 'utf-16le', 'utf-16be', 'utf-8'];
/** Some programs put a zero behind each 0xff, so that no player takes it for sound. */
const restored = (data: Buffer) =>
  Buffer.from(data.toString('latin1').replaceAll('\xff\0', '\xff'), 'latin1');

/** The tag before the sound, ID3 in its versions 2 to 4: names with a size and a text each. */
function first(data: Buffer): string[] {
  if (data.toString('latin1', 0, 3) !== 'ID3') return [];
  const [version = 0, , flags = 0] = data.subarray(3, 6);
  const number = (from: Buffer, step: number) => from.reduce((sum, byte) => sum * step + byte, 0);
  const whole = data.subarray(10, 10 + number(data.subarray(6, 10), 128));
  const tag = flags & 0x80 && version < 4 ? restored(whole) : whole;
  const [long, head] = version === 2 ? [3, 6] : [4, 10];
  // From version 4 on, only seven bits of each byte of a size count.
  const step = version === 4 ? 128 : 256;
  const found: string[] = [];
  let at = flags & 0x40 && version > 2 ? number(tag.subarray(0, 4), step) + (step & 4 ? 4 : 0) : 0;
  while (at + head < tag.length) {
    const name = tag.toString('latin1', at, at + long);
    if (!/^[A-Z][A-Z0-9]+$/.test(name)) break;
    const size = number(tag.subarray(at + long, at + 2 * long), step);
    let text = tag.subarray(at + head, at + head + size);
    if (version === 4 && (tag[at + 9] ?? 0) & 2) text = restored(text);
    if (version === 4 && (tag[at + 9] ?? 0) & 1) text = text.subarray(4);
    at += head + size;
    if (!/^(?:TP1|TT2|TCR|TPE1|TIT2|TCOP)$/.test(name)) continue;
    const marked = text[1] === 0xfe && text[2] === 0xff;
    const kind = marked ? 'utf-16be' : WRITTEN[text[0] ?? 0];
    if (kind) found.push(new TextDecoder(kind).decode(text.subarray(1)));
  }
  return found;
}

/** The tags behind the sound: APE, and the first ID3, which has thirty letters for each name. */
function last(data: Buffer): string[] {
  const found = data.includes('APETAGEX')
    ? ['Artist\0', 'Title\0', 'Copyright\0'].map((name) =>
        item(data, data.indexOf(name) - 8, 4 + name.length),
      )
    : [];
  const end = data.subarray(-4096);
  const at = end.toString('latin1').search(/(?<!APE)TAG(?!\+)[^]{125}/);
  if (at >= 0)
    for (const from of [33, 3]) found.push(letters(end.subarray(at + from, at + from + 30)));
  return found;
}
