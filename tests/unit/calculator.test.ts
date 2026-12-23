import { expect, test } from 'vitest';
import { press, show, START, type Press } from '../../src/apps/calculator/sums.ts';

/** What the display says after these presses, one letter each: C clears and < takes the last digit back. */
const after = (keys: string) =>
  show(
    [...keys.replaceAll(' ', '')].reduce(
      (sum, key) => press(sum, ({ C: 'clear', '<': 'back' }[key] ?? key) as Press),
      START,
    ),
  );

const check = (cases: Readonly<Record<string, string>>) => {
  for (const [keys, shown] of Object.entries(cases)) expect(after(keys), keys).toBe(shown);
};

test('it adds, subtracts, multiplies and divides', () => {
  check({
    '': '0',
    '12 + 30 =': '42',
    '7 - 10 =': '-3',
    '6 * 7 =': '42',
    '9 / 4 =': '2.25',
    '- 5 =': '-5',
    '1 / 3 =': '0.333333333333',
    '2 / 3 =': '0.666666666667',
  });
});

test('it works from left to right, and an operation shows the result so far', () => {
  check({
    '2 + 3 *': '5',
    '2 + 3 * 4 =': '20',
    '10 - 4 - 3 =': '3',
    // The last operation pressed is the one that counts.
    '8 + - * 2 =': '16',
    // A result is the first number of the next sum, and a digit starts a new one.
    '2 + 3 = * 4 =': '20',
    '2 + 3 = 4': '4',
    '2 + 3 = 4 =': '4',
    // With no second number, the first is used twice.
    '5 + =': '10',
  });
});

test('decimals come out as they do on paper', () => {
  check({
    '.5': '0.5',
    '1.': '1.',
    '1.2.3': '1.23',
    '1.50': '1.50',
    '1.50 =': '1.5',
    '.1 + .2 =': '0.3',
    '.3 - .1 - .2 =': '0',
    '2.01 - 2 =': '0.01',
    '4.35 * 100 =': '435',
    '1.1 * 3 =': '3.3',
    '1 / 3 * 3 =': '1',
    '1 / 3 * 3 - 1 =': '0',
    '1 / 49 * 49 - 1 =': '0',
    '1000000.1 - 1000000 =': '0.1',
    '1 + .00000000001 =': '1.00000000001',
    '0 + 0 =': '0',
    // The last place that is still certain beside a number this large.
    '123456789012 + .001 - 123456789012 =': '0.001',
  });
});

test('Backspace takes back what was typed, and leaves a result alone', () => {
  check({
    '123<': '12',
    '1.5<': '1.',
    '1.5<<<<': '0',
    '1.5<< 7': '17',
    '2 + 34< =': '5',
    '2 + 3 = <': '5',
    '12 + <': '12',
  });
});

test('Clear starts again, also in the middle of a sum', () => {
  check({ '12 C': '0', '12 + C 5 =': '5', '12 + 3 C =': '0' });
});

test('dividing by zero says so in plain words, and the next number starts again', () => {
  const words = 'Cannot divide by zero';
  check({
    '5 / 0 =': words,
    '0 / 0 =': words,
    '5 / 0 +': words,
    '5 / 0.00 =': words,
    '5 / 0 = = * -': words,
    '5 / 0 = 7': '7',
    '5 / 0 = .5': '0.5',
    '5 / 0 = 7 + 1 =': '8',
    '5 / 0 = <': '0',
    '5 / 0 = C': '0',
    '0 / 5 =': '0',
  });
});

test('long numbers keep to the display and never show digits that nobody worked out', () => {
  check({
    '1234567890123456': '123456789012',
    '0.1234567890123': '0.12345678901',
    '000': '0',
    '007': '7',
    '999999999999 + 1 =': '1e+12',
    '123456789012 * 1000 =': '1.23456789012e+14',
    '1 / 1000000000 =': '1e-9',
    '0 - 1.23456789012 / 1000000 =': '-0.00000123456789012',
    '999999999999 * 999999999999 + 1 =': '9.99999999998e+23',
  });
  const huge = '999999999999' + '* ='.repeat(4);
  expect(after(huge)).toMatch(/^9\.\d+e\+\d+$/);
  expect(after('999999999999' + '* ='.repeat(9))).toBe('That number is too large');
});
