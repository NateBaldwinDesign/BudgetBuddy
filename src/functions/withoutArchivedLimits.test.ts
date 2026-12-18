import { describe, expect, it } from 'vitest';
import { withoutArchivedLimits } from './withoutArchivedLimits';

const row = { deleted: false };
const allowances = [
  { ...row, id: 'food', archived: false },
  { ...row, id: 'gifts', archived: true, archivedOn: '2026-12-14' },
];
const limits = [
  { ...row, allowanceId: 'food', amountCents: 40000, periodId: null },
  { ...row, allowanceId: 'gifts', amountCents: 150000, periodId: null },
];
const plan = {
  monthlyIds: new Set(['gifts']),
  periods: [
    { id: 'p1', startDate: '2026-12-04' },
    { id: 'p2', startDate: '2026-12-18' },
  ],
};
const ids = (rows: readonly { allowanceId: string }[]) => rows.map((limit) => limit.allowanceId);

describe('withoutArchivedLimits', () => {
  it('drops an archived allowance from a paycheck that hasn’t ended', () => {
    const result = withoutArchivedLimits({
      limits,
      allowances,
      purchases: [],
      periodId: 'p2',
      endDate: '2026-12-31',
    });
    expect(ids(result)).toEqual(['food']);
  });

  it('keeps it on a paycheck that ended before it was archived', () => {
    const result = withoutArchivedLimits({
      limits,
      allowances,
      purchases: [],
      periodId: 'p0',
      endDate: '2026-12-03',
    });
    expect(ids(result)).toEqual(['food', 'gifts']);
  });

  it('keeps it dropped from the paycheck it was archived in, even after that paycheck ends', () => {
    const result = withoutArchivedLimits({
      limits,
      allowances,
      purchases: [],
      periodId: 'p1',
      endDate: '2026-12-17',
    });
    expect(ids(result)).toEqual(['food']);
  });

  it('uses the day it was last changed when the archive date was never saved', () => {
    const result = withoutArchivedLimits({
      limits,
      allowances: [
        { ...row, id: 'food', archived: false },
        { ...row, id: 'gifts', archived: true, updatedAt: '2026-12-14T21:00:00.000Z' },
      ],
      purchases: [],
      periodId: 'p0',
      endDate: '2026-12-03',
    });
    expect(ids(result)).toEqual(['food', 'gifts']);
    expect(
      ids(
        withoutArchivedLimits({
          limits,
          allowances: [
            { ...row, id: 'gifts', archived: true, updatedAt: '2026-12-14T21:00:00.000Z' },
          ],
          purchases: [],
          periodId: 'p1',
          endDate: '2026-12-17',
        }),
      ),
    ).toEqual(['food']);
  });

  it('keeps it while this paycheck has purchases logged to it', () => {
    const purchases = [{ ...row, allowanceId: 'gifts', amountCents: 2000, periodId: 'p2' }];
    const result = withoutArchivedLimits({
      limits,
      allowances,
      purchases,
      periodId: 'p2',
      endDate: '2026-12-31',
    });
    expect(ids(result)).toEqual(['food', 'gifts']);
  });

  it('ignores deleted purchases and purchases in other paychecks', () => {
    const purchases = [
      { deleted: true, allowanceId: 'gifts', amountCents: 2000, periodId: 'p2' },
      { ...row, allowanceId: 'gifts', amountCents: 2000, periodId: 'p0' },
    ];
    const result = withoutArchivedLimits({
      limits,
      allowances,
      purchases,
      periodId: 'p2',
      endDate: '2026-12-31',
    });
    expect(ids(result)).toEqual(['food']);
  });

  it('keeps a monthly allowance when any paycheck that month has purchases for it', () => {
    const purchases = [{ ...row, allowanceId: 'gifts', amountCents: 2000, periodId: 'p1' }];
    const result = withoutArchivedLimits({
      limits,
      allowances,
      purchases,
      periodId: 'p2',
      endDate: '2026-12-31',
      plan,
    });
    expect(ids(result)).toEqual(['food', 'gifts']);
  });

  it('keeps a 2nd-paycheck allowance while its allowance period has purchases for it', () => {
    const onSecond = {
      monthlyIds: new Set(['gifts']),
      periods: [
        ...plan.periods,
        { id: 'p3', startDate: '2027-01-01' },
        { id: 'p4', startDate: '2027-01-15' },
      ],
      paycheckById: new Map([['gifts', 'second' as const]]),
    };
    const purchases = [{ ...row, allowanceId: 'gifts', amountCents: 2000, periodId: 'p2' }];
    const result = withoutArchivedLimits({
      limits,
      allowances,
      purchases,
      periodId: 'p3',
      endDate: '2026-12-31',
      plan: onSecond,
    });
    expect(ids(result)).toEqual(['food', 'gifts']);
  });
});
