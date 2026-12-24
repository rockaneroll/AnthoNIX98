import { disc, letters, line, type Colours, type Pen } from './colours.ts';
import { CALLS, TOP_TIDE } from './rules.ts';
import type { Game } from './state.ts';
import {
  BALL,
  BOATS,
  BUOYS,
  LANE_LETTERS,
  LANES,
  LIGHT,
  MIDDLE,
  ROLLS,
  SIGNALS,
  SLINGS,
  TABLE,
} from './table.ts';

/** What the lamps need to know besides the game: whether a blinking one is lit now, and where the beam points. */
export interface Moment {
  readonly blink: boolean;
  readonly beam: number;
}

function lamp(pen: Pen, x: number, y: number, r: number, lit: boolean, c: Colours, green = false) {
  const [on, off] = green ? [c.green, c.greenOff] : [c.lamp, c.lampOff];
  disc(pen, x, y, r + 1, c.quayDark);
  disc(pen, x, y, r, lit ? on : off);
  if (!lit) return;
  pen.globalAlpha = 0.25;
  disc(pen, x, y, r * 1.9, on);
  pen.globalAlpha = 1;
}

/** The lamps in the floor: the lanes, the calls of the night, the tide, and the ways out. */
function floor(pen: Pen, game: Game, c: Colours, { blink }: Moment) {
  const { night } = game;
  const asked = night.call === undefined ? undefined : CALLS[night.call];
  LANES.forEach((x, i) => {
    const lit = night.lanes[i] === true || (asked?.counts === 'lane' && blink);
    lamp(pen, x, 104, 7, lit, c);
    letters(pen, LANE_LETTERS[i] ?? '', x, 104.5, 9, lit ? c.deep : c.quayLight);
  });
  // The calls lie in a bow, like the hours on a clock, and the last one is the morning.
  [...CALLS.map(({ time }) => time), '06:00'].forEach((time, i, all) => {
    const angle = Math.PI * (0.86 - (0.72 * i) / (all.length - 1));
    const x = MIDDLE + Math.cos(angle) * 76;
    const y = 372 - Math.sin(angle) * 62;
    const lit = night.answered[i] === true || (night.call === i && blink);
    lamp(pen, x, y, 5, lit, c, true);
    letters(pen, time, x, y + 12, 7, c.quayLight);
  });
  for (let tide = 2; tide <= TOP_TIDE; tide += 1) {
    const x = MIDDLE + (tide - 3.5) * 21;
    const lit = night.tide >= tide;
    lamp(pen, x, 382, 7, lit, c);
    letters(pen, `×${tide}`, x, 382.5, 7.5, lit ? c.deep : c.quayLight);
  }
  for (const x of ROLLS.outlanes) {
    lamp(pen, x, 436, 5, night.tug || game.flashes.has('tug'), c, true);
    letters(pen, 'TUG', x, 449, 7, c.quayLight);
  }
  lamp(pen, MIDDLE, 480, 4, game.safe && game.phase !== 'off', c, true);
  letters(pen, 'SAFE', MIDDLE, 491, 7, c.quayLight);
}

function beam(pen: Pen, angle: number, colour: string) {
  const y = LIGHT.y - 30;
  pen.fillStyle = colour;
  pen.beginPath();
  pen.moveTo(LIGHT.x, y);
  pen.arc(LIGHT.x, y, 118, angle - 0.16, angle + 0.16);
  pen.fill();
}

function targets(pen: Pen, { night, flashes, wheel }: Game, c: Colours, { blink }: Moment) {
  const asked = night.call === undefined ? undefined : CALLS[night.call];
  const wanted = (at: string) => asked?.counts === at && blink;
  for (const { x, y, r, id } of BUOYS) {
    const lit = flashes.has(`buoy${id}`);
    disc(pen, x + 2, y + 3, r, c.shadow);
    disc(pen, x, y, r, c.redDark);
    disc(pen, x - 0.6, y - 0.6, r - 1.2, lit ? c.lamp : c.red);
    disc(pen, x, y, r * 0.66, c.white);
    disc(pen, x, y, r * 0.4, lit || wanted('buoy') ? c.lamp : c.redDark);
  }
  SLINGS.forEach(([a, b], id) => {
    if (a && b) line(pen, [a, b], 6, flashes.has(`sling${id}`) ? c.lamp : c.red);
  });
  for (const { ax: x, ay, by, id } of BOATS) {
    const middle = (ay + by) / 2;
    lamp(pen, x + 13, middle, 3, night.boats[id] === true || wanted('boat'), c);
    if (night.boats[id]) continue;
    // A hull with its bow away from the player, and a cabin.
    pen.fillStyle = c.quayLight;
    pen.beginPath();
    pen.moveTo(x, ay - 4);
    pen.quadraticCurveTo(x + 6, ay + 3, x + 4, by + 2);
    pen.lineTo(x - 4, by + 2);
    pen.quadraticCurveTo(x - 6, ay + 3, x, ay - 4);
    pen.fill();
    pen.fillStyle = c.red;
    pen.fillRect(x - 2.5, middle, 5, 7);
  }
  for (const { ax: x, ay, by, id } of SIGNALS) {
    const lit = night.signals[id] === true || wanted('signal');
    line(
      pen,
      [
        [x, ay],
        [x, by],
      ],
      6,
      c.quayDark,
    );
    line(
      pen,
      [
        [x, ay],
        [x, by],
      ],
      3.5,
      lit ? c.green : c.greenOff,
    );
  }
  // The wheel turns on a rod across the way, so it is seen from the side and from the edge.
  const { x, y } = ROLLS.wheel;
  const high = Math.abs(Math.cos(wheel * Math.PI)) * 7 + 1;
  line(
    pen,
    [
      [x - 11, y],
      [x + 11, y],
    ],
    1.5,
    c.quay,
  );
  pen.fillStyle = c.lamp;
  pen.fillRect(x - 8, y - high, 16, high * 2);
  pen.fillStyle = c.redDark;
  pen.fillRect(x - 5, y - high * 0.4, 10, high * 0.8);
}

function flippers(pen: Pen, game: Game, c: Colours) {
  for (const { x, y, length, wide, narrow, angle } of game.flippers) {
    for (const [grow, colour, dx, dy] of [
      [0, c.shadow, 2, 3],
      [0, c.redDark, 0, 0],
      [-1.4, c.red, -0.4, -0.4],
      [-4.2, c.white, -0.6, -0.6],
    ] as const) {
      pen.save();
      pen.translate(x + dx, y + dy);
      pen.rotate(angle);
      pen.fillStyle = colour;
      pen.beginPath();
      pen.arc(0, 0, wide + grow, Math.PI / 2, -Math.PI / 2);
      pen.arc(length, 0, Math.max(0.6, narrow + grow), -Math.PI / 2, Math.PI / 2);
      pen.fill();
      pen.restore();
    }
    disc(pen, x, y, 2.4, c.quayDark);
  }
}

function spring(pen: Pen, pull: number, c: Colours) {
  const top = 475 + pull * 14;
  const coils = 6;
  const step = (TABLE.length - top) / coils;
  const points = Array.from(
    { length: coils + 1 },
    (_, i) => [282 + (i % 2 ? 6 : -6), top + i * step] as const,
  );
  line(pen, points, 2.4, c.quayDark);
  line(pen, points, 1.2, c.quayLight);
  line(
    pen,
    [
      [275, top],
      [289, top],
    ],
    3,
    c.red,
  );
}

function drawBall(pen: Pen, { ball, pull, phase }: Game, c: Colours) {
  if (phase === 'off' || phase === 'between') return;
  const { x } = ball;
  const y = ball.y + (phase === 'ready' ? pull * 14 : 0);
  disc(pen, x + 2.5, y + 3.5, BALL, c.shadow);
  const shine = pen.createRadialGradient(x - 2.5, y - 2.8, 0.5, x, y, BALL);
  shine.addColorStop(0, c.white);
  shine.addColorStop(0.45, c.quay);
  shine.addColorStop(1, c.quayDark);
  pen.fillStyle = shine;
  pen.beginPath();
  pen.arc(x, y, BALL, 0, Math.PI * 2);
  pen.fill();
}

/** Everything that changes, over the backdrop. */
export function drawScene(pen: Pen, game: Game, colours: Colours, moment: Moment): void {
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  floor(pen, game, colours, moment);
  // The light is on while nobody is on the line: that is when a ball in the lighthouse takes a call.
  if (game.night.call === undefined && game.phase !== 'off') beam(pen, moment.beam, colours.beam);
  targets(pen, game, colours, moment);
  spring(pen, game.pull, colours);
  drawBall(pen, game, colours);
  flippers(pen, game, colours);
}
