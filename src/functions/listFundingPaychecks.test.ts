import { describe, expect, it } from 'vitest';
import { listFundingPaychecks } from './listFundingPaychecks';

const period = (startDate: string, endDate: string, deleted = false) => ({
  id: `pay-${startDate}`,
  startDate,
  endDate,
  deleted,
});
const periods = [
  period('2026-11-20', '2026-12-03'),
  period('2026-12-04', '2026-12-17'),
  period('2026-12-18', '2026-12-31'),
  period('2027-01-01', '2027-01-14'),
  period('2027-01-15', '2027-01-28', true),
];
const ids = (list: { id: string }[]) => list.map((item) => item.id);

describe('listFundingPaychecks', () => {
  it('with an end date, lists paychecks starting by then, newest first', () => {
    expect(ids(listFundingPaychecks(periods, '2026-12-24', '2026-12-10', 12))).toEqual([
      'pay-2026-12-18',
      'pay-2026-12-04',
      'pay-2026-11-20',
    ]);
  });

  it('with no end date, lists the current paycheck first, then upcoming ones', () => {
    expect(ids(listFundingPaychecks(periods, null, '2026-12-10', 12))).toEqual([
      'pay-2026-12-04',
      'pay-2026-12-18',
      'pay-2027-01-01',
    ]);
  });

  it('keeps to the limit', () => {
    expect(ids(listFundingPaychecks(periods, null, '2026-12-10', 2))).toEqual([
      'pay-2026-12-04',
      'pay-2026-12-18',
    ]);
  });
});
