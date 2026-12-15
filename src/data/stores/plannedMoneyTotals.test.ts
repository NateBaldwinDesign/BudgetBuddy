import { beforeEach, describe, expect, it } from 'vitest';
import { PayPeriodSchema, IncomeEntrySchema } from '../schemas';
import {
  useIncomeEntriesStore,
  usePayPeriodsStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
  useSavingsPlansStore,
  useMiniBudgetFundingStore,
  useAllowancesStore,
} from './entityStores';
import { getPeriodTotals } from './usePeriodTotals';
import { calculateLeftover, getCarryovers } from './carryoverActions';
import { saveSavingsGoal, saveSavingsPlan } from './savingsActions';
import { getPaycheckTasks } from './paycheckTasks';
import { createMiniBudget, setPaycheckFunding } from './miniBudgetActions';

const meta = { updatedAt: '2026-12-01T00:00:00Z', updatedBy: '', deleted: false };
beforeEach(() => {
  useMiniBudgetFundingStore.setState({ byId: {} });
  useAllowancesStore.setState({ byId: {} });
  useSavingsGoalsStore.setState({ byId: {} });
  useSavingsActivityStore.setState({ byId: {} });
  useSavingsPlansStore.setState({ byId: {} });
  usePayPeriodsStore.setState({
    byId: {
      p: PayPeriodSchema.parse({
        ...meta,
        id: 'p',
        startDate: '2026-12-04',
        endDate: '2026-12-17',
      }),
      next: PayPeriodSchema.parse({
        ...meta,
        id: 'next',
        startDate: '2026-12-18',
        endDate: '2026-12-31',
      }),
    },
  });
  useIncomeEntriesStore.setState({
    byId: {
      pay: IncomeEntrySchema.parse({
        ...meta,
        id: 'pay',
        sourceId: null,
        source: 'paycheck',
        name: 'Pay',
        date: '2026-12-04',
        periodId: 'p',
        expectedCents: 50000,
        actualCents: null,
        isReceived: true,
        notes: '',
      }),
    },
  });
});
describe('persistent planned money totals', () => {
  it('does not release already-moved mini-budget money when its revised total is still planned', async () => {
    const budgetId = await createMiniBudget({ name: 'Holiday', startDate: null, endDate: null });
    await setPaycheckFunding(budgetId, 'p', 12000, 'transferred');
    await expect(setPaycheckFunding(budgetId, 'p', 10000, 'planned')).rejects.toThrow(/already/i);
    expect(getPeriodTotals('p', '2026-12-20')).toMatchObject({
      setAsideCents: 12000,
      setAsideNotTransferredCents: 0,
      leftInPaycheckCents: 38000,
    });
  });
  it('reserves savings after period end without inflating the saved balance or carryover', async () => {
    const goalId = await saveSavingsGoal({
      name: 'Trip',
      balanceCents: 0,
      targetCents: null,
      targetDate: null,
    });
    expect(
      await saveSavingsPlan({
        id: 'plan',
        goalId,
        periodId: 'p',
        amountCents: 12000,
        date: '2026-12-05',
        note: '',
        isTransferred: false,
      }),
    ).toBeNull();
    expect(useSavingsGoalsStore.getState().byId[goalId]?.balanceCents).toBe(0);
    expect(getPeriodTotals('p', '2026-12-20')).toMatchObject({
      savingsCents: 12000,
      savingsNotTransferredCents: 12000,
      leftInPaycheckCents: 38000,
    });
    expect(calculateLeftover('p')).toBe(38000);
    expect(getCarryovers('2026-12-20').next?.cents).toBe(38000);
    expect(getPaycheckTasks('p', '2026-12-20')).toEqual([
      expect.objectContaining({ id: 'plan', kind: 'savings', amountCents: 12000 }),
    ]);
  });
  it('completing a transfer clears its reminder without deducting it twice', async () => {
    const goalId = await saveSavingsGoal({
      name: 'Trip',
      balanceCents: 0,
      targetCents: null,
      targetDate: null,
    });
    const input = {
      id: 'completed-plan',
      goalId,
      periodId: 'p',
      amountCents: 12000,
      date: '2026-12-05',
      note: '',
    };
    await saveSavingsPlan({ ...input, isTransferred: false });
    await saveSavingsPlan({ ...input, isTransferred: true });
    expect(getPeriodTotals('p', '2026-12-20')).toMatchObject({
      savingsCents: 12000,
      savingsNotTransferredCents: 0,
      leftInPaycheckCents: 38000,
    });
    expect(useSavingsGoalsStore.getState().byId[goalId]?.balanceCents).toBe(12000);
    expect(getPaycheckTasks('p', '2026-12-20')).toEqual([]);
  });
  it('does not release already-transferred money when a lower revised total is still planned', async () => {
    const goalId = await saveSavingsGoal({
      name: 'Trip',
      balanceCents: 0,
      targetCents: null,
      targetDate: null,
    });
    const input = { id: 'revised-plan', goalId, periodId: 'p', date: '2026-12-05', note: '' };
    await saveSavingsPlan({ ...input, amountCents: 12000, isTransferred: true });
    await saveSavingsPlan({ ...input, amountCents: 10000, isTransferred: false });
    expect(useSavingsGoalsStore.getState().byId[goalId]?.balanceCents).toBe(12000);
    expect(getPeriodTotals('p', '2026-12-20')).toMatchObject({
      savingsCents: 12000,
      savingsNotTransferredCents: 0,
      leftInPaycheckCents: 38000,
    });
  });
});
