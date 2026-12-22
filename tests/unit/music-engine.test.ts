import { expect, test } from 'vitest';
import type { DeckNews } from '../../src/music/deck.ts';
import { createEngine } from '../../src/music/engine.ts';
import type { MusicSource, PlayerNews } from '../../src/music/source.ts';

/** A source that keeps what it is asked in `calls`, and says only what a test has it say. */
function fake(
  name: string,
  calls: string[],
  answer: (call: string) => PlayerNews | void = () => {},
) {
  const players: ((news: PlayerNews) => void)[] = [];
  const source: MusicSource = {
    name,
    open(hear) {
      players.push(hear);
      const did = (call: string) => {
        calls.push(`${name} ${call}`);
        const said = answer(call);
        if (said) hear(said);
      };
      did('open');
      return {
        load: (song) => did(`load ${song}`),
        play: () => did('play'),
        pause: () => did('pause'),
        seek: (seconds) => did(`seek ${seconds}`),
        volume: (percent) => did(`volume ${percent}`),
        mute: (on) => did(`mute ${on}`),
        close: () => did('close'),
      };
    },
  };
  return { source, players };
}

/** An engine over a tape written as "source song", with everything its players are asked and everything it tells. */
function tape(songs: readonly (readonly [MusicSource, string])[]) {
  const heard: DeckNews[] = [];
  const life = new AbortController();
  const placed = songs.map(([source, song]) => ({ source, song }));
  const engine = createEngine(placed, life.signal, (news) => heard.push(news));
  return { engine, heard, close: () => life.abort() };
}

/** What a player says is heard once the call it came from is over. */
const settled = () => new Promise<void>((resolve) => setTimeout(resolve));

test('the tape goes on by itself from the song it began with, all the way round', async () => {
  const calls: string[] = [];
  const { source, players } = fake('A', calls);
  const { engine, heard } = tape([
    [source, 'one'],
    [source, 'two'],
    [source, 'three'],
  ]);
  engine.prepare(1);
  expect(calls).toEqual(['A open', 'A load two']);
  // The song is ready, so Play only plays it.
  engine.play(1);
  expect(calls.splice(0)).toEqual(['A open', 'A load two', 'A play']);
  for (const song of ['three', 'one']) {
    players[0]!({ state: 'ended' });
    await settled();
    expect(calls.splice(0)).toEqual([`A load ${song}`, 'A play']);
  }
  players[0]!({ state: 'ended' });
  await settled();
  expect(calls).toEqual([]);
  expect(heard.map(({ song, state }) => [song, state])).toEqual([
    [1, 'ended'],
    [2, 'ended'],
    [0, 'ended'],
  ]);
  // The same song again is loaded again, so that it plays from its beginning.
  engine.play(0);
  expect(calls).toEqual(['A load one', 'A play']);
});

test('a song of another source gets a player of its own, as loud as the one before, which is not heard again', async () => {
  const calls: string[] = [];
  const [a, b] = [fake('A', calls), fake('B', calls)];
  const { engine, heard } = tape([
    [a.source, 'one'],
    [b.source, 'two'],
  ]);
  engine.play(0);
  a.players[0]!({ state: 'playing', volume: 40, muted: true });
  a.players[0]!({ state: 'ended' });
  await settled();
  expect(calls).toEqual([
    ...['A open', 'A load one', 'A play', 'A close'],
    ...['B open', 'B volume 40', 'B mute true', 'B load two', 'B play'],
  ]);
  heard.length = 0;
  a.players[0]!({ state: 'playing', volume: 90 });
  b.players[0]!({ state: 'playing' });
  await settled();
  expect(heard).toEqual([{ state: 'playing', song: 1 }]);
});

test('a song that cannot play is passed over when the tape came to it by itself, and says why when it was chosen', async () => {
  const calls: string[] = [];
  const broken = new Set(['load two', 'load three']);
  const { source, players } = fake('A', calls, (call) =>
    broken.has(call) ? { error: 'gone' } : undefined,
  );
  const { engine, heard } = tape([
    [source, 'one'],
    [source, 'two'],
    [source, 'three'],
  ]);
  engine.play(0);
  players[0]!({ state: 'ended' });
  await settled();
  // The round ends with a song that cannot play, and ends all the same.
  expect(heard).toEqual([
    { state: 'ended', song: 0 },
    { error: 'gone', song: 1 },
    { error: 'gone', song: 2 },
    { state: 'ended', song: 2 },
  ]);
  calls.length = heard.length = 0;
  engine.play(1);
  await settled();
  expect(heard).toEqual([{ error: 'gone', song: 1 }]);
  expect(calls.splice(0)).toEqual(['A load two', 'A play']);
  // Another press of Play tries it again, from the start.
  broken.clear();
  engine.send(['play']);
  expect(calls.splice(0)).toEqual(['A load two', 'A play']);
  players[0]!({ state: 'playing' });
  await settled();
  // Once it has played after all, Play after a pause goes on where it was.
  engine.send(['pause']);
  engine.send(['play']);
  expect(calls).toEqual(['A pause', 'A play']);
});

test('a song chosen after one that could not play is loaded once, however early Play is pressed again', async () => {
  const calls: string[] = [];
  const { source, players } = fake('A', calls, (call) =>
    call === 'load one' ? { error: 'gone' } : undefined,
  );
  const { engine } = tape([
    [source, 'one'],
    [source, 'two'],
  ]);
  engine.play(0);
  await settled();
  calls.length = 0;
  engine.play(1);
  players[0]!({ state: 'loading' });
  await settled();
  engine.send(['pause']);
  engine.send(['play']);
  expect(calls).toEqual(['A load two', 'A play', 'A pause', 'A play']);
});

test('what a player said just before it got another song is not heard of the new one', async () => {
  const { source, players } = fake('A', []);
  const { engine, heard } = tape([
    [source, 'one'],
    [source, 'two'],
  ]);
  engine.play(0);
  players[0]!({ state: 'ended' });
  engine.play(1);
  await settled();
  expect(heard).toEqual([]);
});

test('what the visitor asks goes to the player as it is, and nothing once the window is closed', async () => {
  const calls: string[] = [];
  const { source, players } = fake('A', calls);
  const { engine, heard, close } = tape([[source, 'one']]);
  engine.play(0);
  calls.length = 0;
  for (const command of [['seek', 12.5], ['volume', 0], ['mute', false], ['pause']] as const)
    engine.send(command);
  expect(calls.splice(0)).toEqual(['A seek 12.5', 'A volume 0', 'A mute false', 'A pause']);
  players[0]!({ state: 'paused' });
  close();
  await settled();
  engine.send(['play']);
  expect(calls).toEqual(['A close']);
  expect(heard).toEqual([]);
});

test('a player that says its volume and sound once is heard on them at every Play', async () => {
  const { source, players } = fake('A', []);
  const { engine, heard } = tape([[source, 'one']]);
  engine.prepare(0);
  players[0]!({ volume: 70, muted: true });
  await settled();
  heard.length = 0;
  engine.play(0);
  players[0]!({ state: 'playing' });
  players[0]!({ time: 1 });
  await settled();
  expect(heard).toEqual([
    { state: 'playing', volume: 70, muted: true, song: 0 },
    { time: 1, song: 0 },
  ]);
});

test('an empty tape has nothing to prepare', () => {
  expect(() => tape([]).engine.prepare(0)).not.toThrow();
});
