import { beforeEach, describe, expect, it } from 'vitest';
import { calculateLeftover, decideLeftover, listPeriodsNeedingDecision } from './leftoverActions';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useIncomeEntriesStore,
  useIncomeSourcesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
  useSettingsStore,
} from './entityStores';
import { addOneOffIncome, fillUpcoming } from './payPeriodActions';
import { saveBill } from './billActions';
import { savePurchase } from './spendingActions';
import { saveSavingsGoal } from './savingsActions';

const FIRST = 'pay-2026-12-04';
const SECOND = 'pay-2026-12-18';
const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const income = () =>
  Object.values(useIncomeEntriesStore.getState().byId).filter((entry) => !entry.deleted);

beforeEach(async () => {
  localStorage.setItem('budget-buddy.user-email', 'kate@example.com');
  usePayPeriodsStore.setState({ byId: {} });
  useIncomeEntriesStore.setState({ byId: {} });
  useIncomeSourcesStore.setState({ byId: {} });
  useBillsStore.setState({ byId: {} });
  useBillOccurrencesStore.setState({ byId: {} });
  usePurchasesStore.setState({ byId: {} });
  useSavingsGoalsStore.setState({ byId: {} });
  useSavingsActivityStore.setState({ byId: {} });
  useSettingsStore.setState({
    byId: { anchorPayday: { ...meta, id: 'anchorPayday', value: '2026-12-04' } },
  });
  await fillUpcoming('2026-12-05');
  await addOneOffIncome({
    name: 'Paycheck',
    source: 'paycheck',
    date: '2026-12-04',
    amountCents: 300000,
    notes: '',
  });
  await saveBill(
    {
      id: 'rent',
      name: 'Rent',
      type: 'bill',
      categoryId: 'cat-misc',
      amountKind: 'fixed',
      amountCents: 200000,
      autoPay: false,
      graceDays: 0,
      schedule: { kind: 'once', date: '2026-12-10' },
      endDate: null,
      notes: '',
      active: true,
    },
    undefined,
    '2026-12-05',
  );
  await savePurchase({
    amountCents: 40000,
    allowanceId: 'cat-groceries',
    date: '2026-12-06',
    note: '',
  });
});

describe('calculateLeftover', () => {
  it('is money in minus bills and what we spent', () => {
    expect(calculateLeftover(FIRST)).toBe(300000 - 200000 - 40000);
  });
});

describe('listPeriodsNeedingDecision', () => {
  it('asks about a period once it is over', () => {
    expect(listPeriodsNeedingDecision('2026-12-17')).toEqual([]);
    expect(listPeriodsNeedingDecision('2026-12-18').map((period) => period.id)).toEqual([FIRST]);
  });
});

describe('decideLeftover', () => {
  it('rolls the leftover into the next paycheck as money in', async () => {
    await decideLeftover(FIRST, { choice: 'rolled' });
    expect(usePayPeriodsStore.getState().byId[FIRST]).toMatchObject({
      leftoverChoice: 'rolled',
      leftoverAmountCents: 60000,
      status: 'closed',
    });
    expect(income().filter((entry) => entry.periodId === SECOND)).toEqual([
      expect.objectContaining({
        name: 'Left over from Dec 4 paycheck',
        expectedCents: 60000,
        actualCents: 60000,
        isReceived: true,
      }),
    ]);
    expect(listPeriodsNeedingDecision('2026-12-18')).toEqual([]);
  });

  it('carries a shortfall into the next paycheck when we choose to', async () => {
    await savePurchase({
      amountCents: 100000,
      allowanceId: 'cat-misc',
      date: '2026-12-07',
      note: '',
    });
    await decideLeftover(FIRST, { choice: 'rolled' });
    expect(income().find((entry) => entry.periodId === SECOND)).toMatchObject({
      name: 'Short from Dec 4 paycheck',
      expectedCents: -40000,
    });
  });

  it('does not add the rollover twice if both of us choose it', async () => {
    await decideLeftover(FIRST, { choice: 'rolled' });
    await decideLeftover(FIRST, { choice: 'rolled' });
    expect(income().filter((entry) => entry.periodId === SECOND)).toHaveLength(1);
  });

  it('moves the leftover into a savings goal', async () => {
    const goalId = await saveSavingsGoal({
      name: 'Emergency fund',
      balanceCents: 100000,
      targetCents: null,
      targetDate: null,
    });
    await decideLeftover(FIRST, { choice: 'saved', goalId });
    expect(useSavingsGoalsStore.getState().byId[goalId]?.balanceCents).toBe(160000);
    expect(Object.values(useSavingsActivityStore.getState().byId)).toEqual([
      expect.objectContaining({ goalId, amountCents: 60000, periodId: FIRST, date: '2026-12-17' }),
    ]);
    expect(usePayPeriodsStore.getState().byId[FIRST]?.leftoverChoice).toBe('saved');
  });

  it('makes a "Savings" goal when we have none yet', async () => {
    await decideLeftover(FIRST, { choice: 'saved', goalId: null });
    expect(Object.values(useSavingsGoalsStore.getState().byId)).toEqual([
      expect.objectContaining({ name: 'Savings', balanceCents: 60000 }),
    ]);
  });

  it('leaves the money where it is', async () => {
    await decideLeftover(FIRST, { choice: 'left' });
    expect(usePayPeriodsStore.getState().byId[FIRST]?.leftoverChoice).toBe('left');
    expect(income().filter((entry) => entry.periodId === SECOND)).toEqual([]);
  });
});
