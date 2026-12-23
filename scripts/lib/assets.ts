import { readFileSync, writeFileSync } from 'node:fs';
import { credits } from './credits.ts';
import { withoutNotes } from './notes.ts';
import { sha256, type Asset } from './rules.ts';

export interface Listed {
  /** Bytes of hidden notes that were taken out of the file. */
  readonly removed: number;
  /** Whether this kind of file can be looked through for them. */
  readonly known: boolean;
  /** Whom the notes of a song named. */
  readonly named: readonly string[];
}

/**
 * Takes hidden notes out of a file and adds it to assets.json. Earlier entries stay, because earlier files are still in
 * the history.
 */
export function listAsset(path: string, origin: string, license: string): Listed {
  const manifest = JSON.parse(readFileSync('assets.json', 'utf8')) as { assets: Asset[] };
  const data = readFileSync(path);
  const clean = withoutNotes(data);
  const removed = clean && !clean.equals(data) ? data.length - clean.length : 0;
  if (clean && removed) writeFileSync(path, clean);
  const done = { removed, known: clean !== undefined, named: credits(data) };
  const hash = sha256(clean ?? data);
  if (manifest.assets.some((asset) => asset.sha256 === hash)) return done;
  manifest.assets.push({ path, sha256: hash, origin, license });
  writeFileSync('assets.json', `${JSON.stringify(manifest, null, 2)}\n`);
  return done;
}
