import { describe, expect, it } from 'vitest';
import { parsePayCalendar } from './parsePayCalendar';

describe('parsePayCalendar', () => {
  it('reads common date styles, sorts them, and drops repeats', () => {
    const text = ['1/15/2027', '2027-01-01', 'Jan 29, 2027', 'February 12 2027', '1/1/27'].join(
      '\n',
    );
    expect(parsePayCalendar(text)).toEqual({
      dates: ['2027-01-01', '2027-01-15', '2027-01-29', '2027-02-12'],
      problems: [],
    });
  });

  it('uses the first date cell in spreadsheet rows', () => {
    expect(parsePayCalendar('Paycheck\t1/15/2027\t$3,200').dates).toEqual(['2027-01-15']);
  });

  it('reports lines it cannot read instead of guessing', () => {
    expect(parsePayCalendar('Pay date\n1/15/2027\n\nsoon')).toEqual({
      dates: ['2027-01-15'],
      problems: [
        { lineNumber: 1, text: 'Pay date' },
        { lineNumber: 4, text: 'soon' },
      ],
    });
  });

  it('rejects impossible dates', () => {
    expect(parsePayCalendar('2/30/2027').problems).toHaveLength(1);
  });
});
