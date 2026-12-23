/** What the calculator works out, from one press to the next. Nothing here touches the page. */
export type Operation = '+' | '-' | '*' | '/';
export type Digit = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9';
export type Press = Digit | Operation | '.' | '=' | 'clear' | 'back';

export interface Sum {
  /** The number being typed, such as "0." or "12.50". There is none while the display shows a result. */
  readonly typed?: string;
  readonly value: number;
  /** The first number and the operation, until the second number is there. */
  readonly waiting?: { readonly left: number; readonly operation: Operation };
  /** Why there is no result. */
  readonly problem?: string;
}

export const START: Sum = { typed: '0', value: 0 };
/** As many digits as fit the display. A result is worked out more exactly than it is shown. */
export const DIGITS = 12;
/** What a number in JavaScript holds for certain. */
const EXACT = 15;

/** 0.3 - 0.1 leaves a crumb behind the last digit that the larger number can vouch for: this sweeps it away. */
function add(a: number, b: number): number {
  const places = EXACT - Math.ceil(Math.log10(Math.max(Math.abs(a), Math.abs(b))));
  return places >= 0 && places <= 100 ? Number((a + b).toFixed(places)) : a + b;
}

function work(left: number, operation: Operation, right: number): Sum {
  if (operation === '/' && right === 0) return { value: 0, problem: 'Cannot divide by zero' };
  const value = {
    '+': () => add(left, right),
    '-': () => add(left, -right),
    '*': () => left * right,
    '/': () => left / right,
  }[operation]();
  return Number.isFinite(value) ? { value } : { value: 0, problem: 'That number is too large' };
}

/** Works out what waits. With nothing waiting, the number on the display is the result. */
const finish = ({ waiting, value }: Sum): Sum =>
  waiting ? work(waiting.left, waiting.operation, value) : { value };

const type = (sum: Sum, typed: string): Sum => ({ ...sum, typed, value: Number(typed) });

/** The calculator after one more press. It works from left to right: 2 + 3 * 4 = is 20, as in 1998. */
export function press(sum: Sum, key: Press): Sum {
  if (key === 'clear') return START;
  if (sum.problem) return /[\d.]/.test(key) ? press(START, key) : key === 'back' ? START : sum;
  const { typed } = sum;
  switch (key) {
    case '=':
      return finish(sum);
    case '+':
    case '-':
    case '*':
    case '/': {
      // Straight after another operation it takes that one's place.
      const done = typed === undefined ? { value: sum.value } : finish(sum);
      return done.problem ? done : { ...done, waiting: { left: done.value, operation: key } };
    }
    case 'back':
      return typed === undefined ? sum : type(sum, typed.slice(0, -1) || '0');
    case '.':
      return typed?.includes('.') ? sum : type(sum, `${typed ?? '0'}.`);
    default:
      if (typed === undefined || typed === '0') return type(sum, key);
      return typed.replace('.', '').length < DIGITS ? type(sum, typed + key) : sum;
  }
}

/** What the display says. A number with more digits before its point than fit is written as 1.5e+12. */
export function show({ problem, typed, value }: Sum): string {
  if (problem) return problem;
  if (typed !== undefined) return typed;
  const rounded = Number(value.toPrecision(DIGITS));
  return Math.abs(rounded) < 10 ** DIGITS ? String(rounded) : rounded.toExponential();
}
