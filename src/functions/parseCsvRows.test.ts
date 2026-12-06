import { describe, expect, it } from 'vitest';
import { parseCsvRows } from './parseCsvRows';

describe('parseCsvRows', () => {
  it('splits rows and cells, trimming spaces', () => {
    expect(parseCsvRows('a, b ,c\r\nd,e,f')).toEqual([
      ['a', 'b', 'c'],
      ['d', 'e', 'f'],
    ]);
  });

  it('keeps commas and quotes inside quoted cells', () => {
    expect(parseCsvRows('"$1,000","say ""hi""",x')).toEqual([['$1,000', 'say "hi"', 'x']]);
  });

  it('drops a trailing empty line', () => {
    expect(parseCsvRows('a,b\n')).toEqual([['a', 'b']]);
  });

  it('splits on tabs when asked, for rows pasted from a spreadsheet', () => {
    expect(parseCsvRows('12/10\tTRUE\t$1,200.00\tRent\n', '\t')).toEqual([
      ['12/10', 'TRUE', '$1,200.00', 'Rent'],
    ]);
  });
});
