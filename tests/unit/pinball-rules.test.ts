import { expect, test } from 'vitest';
import {
  CALLS,
  count,
  newBall,
  newNight,
  POINTS,
  shiftLanes,
  TOP_TIDE,
  type Event,
} from '../../src/apps/pinball/rules.ts';

const started = () => {
  const night = newNight();
  newBall(night);
  return night;
};
const lanes: readonly Event[] = [0, 1, 2, 3].map((id) => ({ at: 'lane', id }));
const boats: readonly Event[] = [0, 1, 2].map((id) => ({ at: 'boat', id }));

test('each part has its points, and the tide multiplies them until the ball is lost', () => {
  const night = started();
  count(night, { at: 'buoy' });
  expect(night.score).toBe(POINTS.buoy);
  for (const event of lanes) count(night, event);
  expect(night.tide).toBe(2);
  expect(night.lanes).toEqual([false, false, false, false]);
  const before = night.score;
  count(night, { at: 'sling' });
  expect(night.score - before).toBe(POINTS.sling * 2);
  for (let i = 0; i < 9; i += 1) for (const event of lanes) count(night, event);
  expect(night.tide).toBe(TOP_TIDE);
  newBall(night);
  expect(night.tide).toBe(1);
});

test('the lit lanes move with the flippers, and come back after a round', () => {
  const night = started();
  count(night, { at: 'lane', id: 0 });
  shiftLanes(night, 1);
  expect(night.lanes).toEqual([false, true, false, false]);
  shiftLanes(night, -1);
  shiftLanes(night, -1);
  expect(night.lanes).toEqual([false, false, false, true]);
});

test('a call is on the line from the first ball, and each hit of its kind counts for it', () => {
  const night = started();
  expect(night.call).toBe(0);
  const first = CALLS[0];
  expect(night.left).toBe(first?.takes);
  count(night, { at: 'buoy' });
  expect(night.left).toBe(first?.takes);
  // The same lane again counts too, although its lamp is lit already.
  count(night, { at: 'lane', id: 0 });
  count(night, { at: 'lane', id: 0 });
  expect(night.left).toBe((first?.takes ?? 0) - 2);
});

test('after an answer the lighthouse or a lane to a flipper takes the next call, and a lost ball keeps it', () => {
  for (const at of ['light', 'inlane'] as const) {
    const night = started();
    for (const event of lanes) count(night, event);
    expect(night.answered).toEqual([true, false, false, false]);
    expect(night.call).toBeUndefined();
    expect(night.said).toContain(CALLS[0]?.says);
    expect(count(night, { at })).toBe('call');
    expect(night.call).toBe(1);
    count(night, { at: 'boat', id: 0 });
    newBall(night);
    expect(night.left).toBe(2);
    // While somebody is on the line nobody else is taken.
    expect(count(night, { at })).not.toBe('call');
    expect(night.call).toBe(1);
  }
});

test('all four calls bring the morning: a ball more, and the night begins again', () => {
  const night = started();
  const hits: Record<string, Event> = {
    lane: { at: 'lane', id: 1 },
    boat: { at: 'boat', id: 2 },
    buoy: { at: 'buoy' },
    signal: { at: 'signal', id: 0 },
  };
  let last = '';
  for (const { counts, takes } of CALLS) {
    count(night, { at: 'light' });
    const event = hits[counts];
    for (let i = 0; event && i < takes; i += 1) last = count(night, event);
  }
  expect(last).toBe('morning');
  expect(night.extra).toBe(1);
  expect(night.answered).toEqual(CALLS.map(() => false));
  expect(night.score).toBeGreaterThan(POINTS.morning + CALLS.length * POINTS.call);
});

test('the three signals bring the tug back, and the three boats sail again', () => {
  const night = started();
  night.tug = false;
  for (const id of [0, 1, 2]) count(night, { at: 'signal', id });
  expect(night.tug).toBe(true);
  for (const event of boats) count(night, event);
  expect(night.boats).toEqual([false, false, false]);
});
