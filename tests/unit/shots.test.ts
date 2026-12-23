import { expect, test } from 'vitest';
import { ownShots } from '../../scripts/lib/shots.ts';

test('only the windows a copy added get a picture of their own, apart from the others', () => {
  const builtIn = [{ id: 'assistant' }, { id: 'music' }];
  // A window that comes with the desktop, with one setting changed, is still that window.
  const windows = [{ id: 'assistant', openAtStart: true }, { id: 'phone' }, { id: 'kiln-log' }];
  expect(ownShots(windows, builtIn)).toEqual([
    { id: 'phone', file: 'window-phone' },
    { id: 'kiln-log', file: 'window-kiln-log' },
  ]);
});
