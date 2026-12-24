import { disc, letters, line, type Colours, type Pen } from './colours.ts';
import {
  ARCH,
  GATE,
  LANE,
  LANE_END,
  LANE_TOP,
  LIGHT,
  POSTS,
  RAILS,
  SLINGS,
  TABLE,
} from './table.ts';

/** The order in which the pixels of a 4 by 4 square change colour, as in the pictures of a screen with 256 colours. */
const DITHER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const SHADES = 5;

/** Water that is lighter around the lighthouse, in a few plain shades that are mixed pixel by pixel. */
function water({ deep, water, wave }: Colours): HTMLCanvasElement {
  const sheet = document.createElement('canvas');
  Object.assign(sheet, TABLE, { height: TABLE.length });
  const pen = sheet.getContext('2d');
  if (!pen) return sheet;
  pen.fillStyle = deep;
  pen.fillRect(0, 0, sheet.width, sheet.height);
  for (let y = 0; y < sheet.height; y += 1) {
    for (let x = 0; x < sheet.width; x += 1) {
      const far = Math.hypot(x - 170, (y - 170) * 0.8) / 330;
      const light = Math.max(0, 1 - far) * SHADES;
      const mixed = (DITHER[(y % 4) * 4 + (x % 4)] ?? 0) / 16;
      const shade = Math.floor(light + mixed) / SHADES;
      if (shade <= 0) continue;
      pen.globalAlpha = Math.min(1, shade);
      pen.fillStyle = water;
      pen.fillRect(x, y, 1, 1);
    }
  }
  pen.globalAlpha = 0.5;
  pen.fillStyle = wave;
  // Small waves in rows that are shifted against each other, each three pixels up and down.
  for (let row = 0; row * 17 < sheet.height; row += 1) {
    for (let x = (row * 31) % 43; x < sheet.width; x += 43) {
      const y = row * 17 + ((x * 7) % 5);
      for (const [dx, dy] of [
        [0, 1],
        [1, 0],
        [2, 0],
        [3, 1],
        [4, 1],
        [5, 0],
        [6, 0],
        [7, 1],
      ] as const)
        pen.fillRect(x + dx, y + dy, 1, 1);
    }
  }
  return sheet;
}

/** The quay: everything the ball never reaches. */
function land(pen: Pen, colours: Colours) {
  pen.fillStyle = colours.stone;
  const { width, length } = TABLE;
  pen.beginPath();
  pen.rect(0, 0, width, length);
  pen.moveTo(10, length);
  pen.lineTo(10, ARCH.y);
  pen.arc(ARCH.x, ARCH.y, ARCH.r, Math.PI, 0);
  pen.lineTo(292, length);
  pen.closePath();
  pen.fill('evenodd');
  const [left = [], , , right = [], guide = [], other = []] = RAILS;
  const fill = (points: readonly (readonly [number, number])[]) => {
    pen.beginPath();
    for (const [x, y] of points) pen.lineTo(x, y);
    pen.fill();
  };
  fill(left.slice(1, 5));
  fill(right);
  // The lane's floor is a plain dark board.
  pen.fillStyle = colours.floor;
  pen.fillRect(LANE.left, LANE.mouth + 4, 21, length);
  pen.fillStyle = colours.stone;
  for (const [i, points] of [guide, other].entries()) {
    const edge = points.at(-1) ?? [0, 0];
    fill([...points, [edge[0], length], [i ? 244 : 34, length]]);
  }
}

/** A wall seen from above, lit from the upper left. */
function rail(pen: Pen, points: readonly (readonly [number, number])[], colours: Colours) {
  line(pen, points, 5, colours.quayDark);
  line(pen, points, 3.2, colours.quay, [-0.3, -0.3]);
  line(pen, points, 1.1, colours.quayLight, [-1, -1]);
}

function arch(pen: Pen, colours: Colours) {
  for (const [width, colour, shift] of [
    [5, colours.quayDark, 0],
    [3.2, colours.quay, -0.3],
    [1.1, colours.quayLight, -1],
  ] as const) {
    pen.strokeStyle = colour;
    pen.lineWidth = width;
    pen.beginPath();
    pen.arc(ARCH.x + shift, ARCH.y + shift, ARCH.r, Math.PI, 0);
    pen.stroke();
  }
}

function tower(pen: Pen, { red, redDark, white, quayDark }: Colours) {
  const { x } = LIGHT;
  const y = LIGHT.y - 30;
  disc(pen, x + 2, y + 3, 11, quayDark);
  for (const [r, colour] of [
    [11, redDark],
    [10, red],
    [7.5, white],
    [5, red],
  ] as const)
    disc(pen, x, y, r, colour);
}

/** Everything that never changes, drawn once for each size of the window. */
export function drawBackdrop(pen: Pen, colours: Colours): void {
  pen.lineCap = 'round';
  pen.lineJoin = 'round';
  pen.imageSmoothingEnabled = false;
  pen.drawImage(water(colours), 0, 0);
  land(pen, colours);
  const posts = POSTS.map(
    (x) =>
      [
        [x, LANE_TOP],
        [x, LANE_END],
      ] as const,
  );
  const gate = [
    [GATE.ax, GATE.ay],
    [GATE.bx, GATE.by],
  ] as const;
  for (const points of [...RAILS, ...posts]) line(pen, points, 5, colours.shadow, [2, 3]);
  arch(pen, colours);
  for (const points of [...RAILS, ...posts]) rail(pen, points, colours);
  line(pen, gate, 1.6, colours.red);
  for (const [a, b, c] of SLINGS) {
    if (!a || !b || !c) continue;
    line(pen, [a, b, c, a], 7, colours.shadow, [2, 3]);
    pen.fillStyle = colours.stone;
    pen.beginPath();
    for (const [x, y] of [a, b, c]) pen.lineTo(x, y);
    pen.fill();
    line(pen, [b, c, a], 6, colours.quayDark);
    line(pen, [b, c, a], 3, colours.quay, [-0.4, -0.4]);
  }
  tower(pen, colours);
  letters(pen, 'HARBOUR', 139, 268, 13, colours.wave);
  letters(pen, 'PINBALL', 139, 283, 13, colours.wave);
}
