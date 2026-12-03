import { describe, expect, it } from 'vitest';
import { parseMoneyInput } from './parseMoneyInput';

describe('parseMoneyInput', () => {
  it.each([
    ['98.12', 9812],
    ['$1,000.50', 100050],
    ['  42 ', 4200],
    ['0.5', 50],
    ['.99', 99],
    ['-$212.00', -21200],
    ['(212.00)', -21200],
    ['1000', 100000],
  ])('reads %j as %i cents', (input, expected) => {
    expect(parseMoneyInput(input)).toBe(expected);
  });

  it.each(['', 'abc', '1.234', '12..3', '$', '1,00,0.5x'])('rejects %j', (input) => {
    expect(parseMoneyInput(input)).toBeNull();
  });
});
