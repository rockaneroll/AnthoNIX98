/**
 * Lists a picture or sound in assets.json, and takes out the notes it may carry, such as where a photo was taken:
 * npm run asset -- public/sea.jpg "My own photo" "All rights reserved"
 */
import { listAsset } from './lib/assets.ts';

const [path, origin, license] = process.argv.slice(2);
if (path && origin && license) {
  const { cleaned, known, named } = listAsset(path, origin, license);
  console.log(`${path} is listed`);
  if (cleaned) console.log('Hidden notes were taken out of the file');
  if (named.length)
    console.log(`They named: ${named.join(', ')}. Publish the song only if you may.`);
  if (!known)
    console.log(
      'Hidden notes, such as a place or a name, cannot be looked for in this file. They can be in a JPEG, PNG, WebP, WAV or MP3 that is not damaged, so save it as one of these if you can.',
    );
} else {
  console.error('Give the file, where it comes from and its licence, each in quotes');
  process.exitCode = 1;
}
