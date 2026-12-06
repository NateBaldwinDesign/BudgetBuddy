import { describe, expect, it } from 'vitest';
import { parseSheetCheckRows } from './parseSheetCheckRows';

const TODAY = '2026-12-12';

describe('parseSheetCheckRows', () => {
  it('reads tab-separated rows pasted from the sheet, skipping the header', () => {
    const text = [
      'Due Date\tAuto Pay\tAmount\tCompany\tCategory\tPaid',
      '12/10\tTRUE\t$75.00\tComcast\tInternet\tTRUE',
      '12/15\tFALSE\t1,200\tRent\tHousing\tFALSE',
      '',
    ].join('\n');
    expect(parseSheetCheckRows(text, TODAY)).toEqual({
      rows: [
        {
          dueDate: '2026-12-10',
          autoPay: true,
          amountCents: 7500,
          company: 'Comcast',
          categoryName: 'Internet',
          isPaid: true,
        },
        {
          dueDate: '2026-12-15',
          autoPay: false,
          amountCents: 120000,
          company: 'Rent',
          categoryName: 'Housing',
          isPaid: false,
        },
      ],
      problems: [],
    });
  });

  it('reads comma-separated rows too', () => {
    expect(parseSheetCheckRows('12/10,,75,Comcast,Internet,', TODAY).rows).toHaveLength(1);
  });

  it('lists rows it can’t read instead of guessing', () => {
    const result = parseSheetCheckRows(
      'soon\tFALSE\t$75\tComcast\t\t\n12/10\t\tlots\tGym\t\t',
      TODAY,
    );
    expect(result.rows).toEqual([]);
    expect(result.problems).toEqual(['soon FALSE $75 Comcast', '12/10 lots Gym']);
  });

  it('skips rows with no company, like totals', () => {
    expect(parseSheetCheckRows('\t\t$1,275.00\t\t\t', TODAY)).toEqual({ rows: [], problems: [] });
  });
});
