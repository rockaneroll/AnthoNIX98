/**
 * Whom the notes of a song name: its artist, title and copyright. They are read out before they are taken out, because
 * after that nothing in the file tells whose song it is. For MP3 and WAV.
 */
export function credits(bytes: Uint8Array): string[] {
  const data = Buffer.from(bytes);
  const song = data.toString('latin1', 0, 3) === 'ID3';
  if (!song && data.toString('latin1', 8, 12) !== 'WAVE') return [];
  const found: string[] = [];
  for (const name of song ? ['TPE1', 'TIT2', 'TCOP'] : ['IART', 'INAM', 'ICOP']) {
    const at = data.indexOf(name);
    if (at < 0 || at + 11 > data.length) continue;
    const said = song
      ? spoken(data, at)
      : data.subarray(at + 8, at + 8 + data.readUInt32LE(at + 4));
    const clean = said
      .toString()
      .replace(/\p{C}+/gu, ' ')
      .trim();
    if (clean) found.push(clean.slice(0, 100));
  }
  return found;
}

/** An ID3 text: its size, two bytes of settings, how the letters are written, and the letters. */
function spoken(data: Buffer, at: number): string {
  // From version 4 on, only seven bits of each byte of a size count.
  const step = data[3] === 4 ? 128 : 256;
  const size = [4, 5, 6, 7].reduce((sum, next) => sum * step + (data[at + next] ?? 0), 0);
  const letters = data.subarray(at + 11, at + 10 + size);
  const written = data[at + 10];
  const kind =
    written === 0
      ? 'latin1'
      : written === 3
        ? 'utf-8'
        : letters[0] === 0xff
          ? 'utf-16le'
          : 'utf-16be';
  return new TextDecoder(kind).decode(letters);
}
