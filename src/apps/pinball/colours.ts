/** The colours of the table, by what they are for. Their values are in tokens.css. */
const NAMES = {
  deep: '--pinball-deep',
  water: '--pinball-water',
  wave: '--pinball-wave',
  floor: '--pinball-floor',
  quay: '--pinball-quay',
  quayLight: '--pinball-quay-light',
  quayDark: '--pinball-quay-dark',
  stone: '--pinball-stone',
  red: '--pinball-red',
  redDark: '--pinball-red-dark',
  white: '--pinball-white',
  lamp: '--pinball-lamp',
  lampOff: '--pinball-lamp-off',
  green: '--pinball-green',
  greenOff: '--pinball-green-off',
  shadow: '--pinball-shadow',
  beam: '--pinball-beam',
} as const;

export type Colours = Readonly<Record<keyof typeof NAMES, string>>;

export function readColours(element: Element): Colours {
  const style = getComputedStyle(element);
  return Object.fromEntries(
    Object.entries(NAMES).map(([name, variable]) => [name, style.getPropertyValue(variable)]),
  ) as Colours;
}

export type Pen = CanvasRenderingContext2D;

export function disc(pen: Pen, x: number, y: number, r: number, colour: string): void {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.arc(x, y, r, 0, Math.PI * 2);
  pen.fill();
}

export function line(
  pen: Pen,
  points: readonly (readonly [number, number])[],
  width: number,
  colour: string,
  [dx, dy]: readonly [number, number] = [0, 0],
): void {
  pen.strokeStyle = colour;
  pen.lineWidth = width;
  pen.beginPath();
  for (const [x, y] of points) pen.lineTo(x + dx, y + dy);
  pen.stroke();
}

export function letters(
  pen: Pen,
  text: string,
  x: number,
  y: number,
  size: number,
  colour: string,
) {
  pen.font = `bold ${size}px Tahoma, Geneva, Verdana, sans-serif`;
  pen.textAlign = 'center';
  pen.textBaseline = 'middle';
  pen.fillStyle = colour;
  pen.fillText(text, x, y);
}
