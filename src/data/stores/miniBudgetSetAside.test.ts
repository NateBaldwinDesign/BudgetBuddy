import { describe, expect, it } from 'vitest';
import { accountMiniBudgets } from '../../functions/accountMiniBudgets';
import { summarizeMiniBudgetPeriod } from './miniBudgetSetAside';

const budget = {
  id: 'holiday',
  name: 'Holiday',
  kind: 'miniBudget' as const,
  otherMoneyCents: 0,
  deleted: false,
};
const periods = [
  { id: 'first', startDate: '2027-01-01', endDate: '2027-01-14' },
  { id: 'next', startDate: '2027-01-15', endDate: '2027-01-28' },
];

describe('mini budget paycheck presentation', () => {
  it('separates spending from unused same-paycheck reserve without changing its total cost', () => {
    const accounting = accountMiniBudgets({
      allowances: [budget],
      payPeriods: periods,
      funding: [
        {
          id: 'reserve',
          allowanceId: budget.id,
          source: 'paycheck',
          periodId: 'first',
          goalId: null,
          amountCents: 30000,
          deleted: false,
        },
      ],
      purchases: [
        {
          id: 'buy',
          allowanceId: budget.id,
          periodId: 'first',
          date: '2027-01-05',
          amountCents: 10000,
          deleted: false,
        },
      ],
    });
    expect(summarizeMiniBudgetPeriod(accounting, [budget], 'first')).toMatchObject({
      spendingCents: 10000,
      setAside: [{ allowanceId: budget.id, name: budget.name, cents: 20000 }],
    });
  });

  it('does not make the originating paycheck larger when a later paycheck spends its reserve', () => {
    const accounting = accountMiniBudgets({
      allowances: [budget],
      payPeriods: periods,
      funding: [
        {
          id: 'reserve',
          allowanceId: budget.id,
          source: 'paycheck',
          periodId: 'first',
          goalId: null,
          amountCents: 30000,
          deleted: false,
        },
      ],
      purchases: [
        {
          id: 'buy',
          allowanceId: budget.id,
          periodId: 'next',
          date: '2027-01-20',
          amountCents: 10000,
          deleted: false,
        },
      ],
    });
    expect(summarizeMiniBudgetPeriod(accounting, [budget], 'first').setAside[0]?.cents).toBe(30000);
    expect(summarizeMiniBudgetPeriod(accounting, [budget], 'next').spendingCents).toBe(0);
  });
});
