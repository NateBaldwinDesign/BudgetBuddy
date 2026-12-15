import { beforeEach, describe, expect, it } from 'vitest';
import { goalPaymentId, totalGoalSavings } from '../../functions/planGoalSavings';
import { PayPeriodSchema } from '../schemas';
import { getDatabase } from '../storage/database';
import {
  usePayPeriodsStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
  useSavingsPlansStore,
} from './entityStores';
import { getGoalSavingsForPeriod } from './goalSavings';
import {
  addSavingsActivity,
  ensureSavingsPlans,
  removeSavingsGoal,
  removeSavingsPlan,
  saveSavingsGoal,
  saveSavingsPlan,
} from './savingsActions';

const period = PayPeriodSchema.parse({
  id: 'dec4',
  startDate: '2026-12-04',
  endDate: '2026-12-17',
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: '',
});
const details = {
  goalId: 'trip',
  amountCents: 2000,
  date: '2026-12-10',
  note: '',
  isTransferred: false,
};
const plans = () => useSavingsPlansStore.getState().list();
const balance = () => useSavingsGoalsStore.getState().byId.trip?.balanceCents;

beforeEach(async () => {
  const database = getDatabase();
  await Promise.all([
    database.savingsPlans.clear(),
    database.savingsGoals.clear(),
    database.savingsActivity.clear(),
    database.outbox.clear(),
  ]);
  useSavingsPlansStore.setState({ byId: {} });
  useSavingsGoalsStore.setState({ byId: {} });
  useSavingsActivityStore.setState({ byId: {} });
  usePayPeriodsStore.setState({ byId: { dec4: period } });
  await saveSavingsGoal({
    id: 'trip',
    name: 'Trip',
    balanceCents: 5000,
    targetCents: null,
    targetDate: null,
  });
});

describe('persisted savings plans', () => {
  it('reserves separate manual contributions without changing actual savings, even after period end', async () => {
    expect(await saveSavingsPlan(details)).toBeNull();
    expect(await saveSavingsPlan(details)).toBeNull();
    expect(new Set(plans().map((row) => row.id)).size).toBe(2);
    expect(plans()[0]?.id).not.toBe(goalPaymentId('trip', 'dec4'));
    expect(balance()).toBe(5000);
    expect(useSavingsActivityStore.getState().list()).toEqual([]);
    expect(totalGoalSavings(getGoalSavingsForPeriod('dec4'), true)).toBe(4000);
  });

  it('records completion once, retains earlier actual money on a revision, and reverses only explicitly', async () => {
    await saveSavingsPlan({ ...details, isTransferred: true });
    const id = plans()[0]?.id;
    if (!id) throw new Error('Expected the saved contribution.');
    await saveSavingsPlan({ ...details, id, isTransferred: true });
    expect(balance()).toBe(7000);
    await saveSavingsPlan({ ...details, id, amountCents: 3500 });
    expect(balance()).toBe(7000);
    expect(getGoalSavingsForPeriod('dec4')[0]).toMatchObject({
      planId: id,
      plannedCents: 3500,
      savedCents: 2000,
      pendingCents: 1500,
      isPersistent: true,
      isTransferred: false,
    });
    expect(totalGoalSavings(getGoalSavingsForPeriod('dec4'), true)).toBe(3500);
    await saveSavingsPlan({ ...details, id, amountCents: 3500, isTransferred: true });
    expect(balance()).toBe(8500);
    await saveSavingsPlan({ ...details, id, amountCents: 3500, reverseTransfer: true });
    expect(balance()).toBe(5000);
    expect(useSavingsActivityStore.getState().list()).toEqual([]);
    expect(getGoalSavingsForPeriod('dec4')[0]?.pendingCents).toBe(3500);
  });

  it('cancels recurring savings with a zero override and does not recreate it', async () => {
    await saveSavingsGoal({
      id: 'trip',
      name: 'Trip',
      balanceCents: 5000,
      targetCents: null,
      targetDate: null,
      regularAmountCents: 2000,
    });
    await Promise.all([ensureSavingsPlans('2026-12-10'), ensureSavingsPlans('2026-12-10')]);
    expect(plans()).toHaveLength(1);
    const id = goalPaymentId('trip', 'dec4');
    await removeSavingsPlan(id);
    await ensureSavingsPlans('2026-12-10');
    expect(plans()).toEqual([expect.objectContaining({ id, amountCents: 0 })]);
    expect(totalGoalSavings(getGoalSavingsForPeriod('dec4'), false)).toBe(0);
    expect(balance()).toBe(5000);
  });

  it('backfills only fixed legacy actuals without changing balances or creating past pending plans', async () => {
    usePayPeriodsStore.setState({
      byId: {
        dec4: period,
        old: { ...period, id: 'old', startDate: '2026-11-06', endDate: '2026-11-19' },
      },
    });
    await addSavingsActivity({
      id: goalPaymentId('trip', 'old'),
      goalId: 'trip',
      periodId: 'old',
      amountCents: 1000,
      date: '2026-11-12',
      note: 'Saved',
    });
    await addSavingsActivity({
      id: 'leftover_old',
      goalId: 'trip',
      periodId: 'old',
      amountCents: 500,
      date: '2026-11-12',
      note: '',
    });
    expect(getGoalSavingsForPeriod('old', '2026-12-10')).toEqual([
      expect.objectContaining({ savedCents: 1000, pendingCents: 0 }),
    ]);
    await ensureSavingsPlans('2026-12-10');
    await ensureSavingsPlans('2026-12-10');
    expect(plans()).toEqual([
      expect.objectContaining({
        id: goalPaymentId('trip', 'old'),
        amountCents: 1000,
        isTransferred: true,
      }),
    ]);
    expect(balance()).toBe(6500);
  });

  it('freezes the current reservation, leaves future previews derived, and does not invent old plans', async () => {
    const future = { ...period, id: 'dec18', startDate: '2026-12-18', endDate: '2026-12-31' };
    const old = { ...period, id: 'old', startDate: '2026-11-20', endDate: '2026-12-03' };
    usePayPeriodsStore.setState({ byId: { old, dec4: period, dec18: future } });
    await saveSavingsGoal({
      id: 'trip',
      name: 'Trip',
      balanceCents: 5000,
      targetCents: null,
      targetDate: null,
      regularAmountCents: 2000,
    });
    await ensureSavingsPlans('2026-12-10');
    await saveSavingsGoal({
      id: 'trip',
      name: 'Trip',
      balanceCents: 5000,
      targetCents: null,
      targetDate: null,
      regularAmountCents: 3000,
    });
    await ensureSavingsPlans('2026-12-11');
    expect(plans()).toEqual([expect.objectContaining({ periodId: 'dec4', amountCents: 2000 })]);
    expect(getGoalSavingsForPeriod('dec18')[0]).toMatchObject({
      plannedCents: 3000,
      isPersistent: false,
    });
    expect(totalGoalSavings(getGoalSavingsForPeriod('old'), true)).toBe(0);
    expect(getGoalSavingsForPeriod('old', '2026-12-10')).toEqual([]);
    expect(getGoalSavingsForPeriod('dec4', '2026-12-20')[0]).toMatchObject({
      plannedCents: 2000,
      pendingCents: 2000,
      isPersistent: true,
    });
    await ensureSavingsPlans('2026-12-20');
    expect(plans().map((row) => [row.periodId, row.amountCents])).toEqual([
      ['dec4', 2000],
      ['dec18', 3000],
    ]);
  });

  it('serializes two actual contributions and removes only the selected balance effect', async () => {
    await Promise.all([
      saveSavingsPlan({ ...details, id: 'first', isTransferred: true }),
      saveSavingsPlan({ ...details, id: 'second', amountCents: 1000, isTransferred: true }),
    ]);
    expect(balance()).toBe(8000);
    await removeSavingsPlan('first');
    await removeSavingsPlan('first');
    expect(balance()).toBe(6000);
    expect(totalGoalSavings(getGoalSavingsForPeriod('dec4'), true)).toBe(1000);
    expect(useSavingsActivityStore.getState().list()).toEqual([
      expect.objectContaining({ id: 'second', amountCents: 1000 }),
    ]);
  });

  it('prevents goal deletion until its pending contributions are resolved', async () => {
    await saveSavingsPlan(details);
    await expect(removeSavingsGoal('trip')).rejects.toThrow(/planned savings/i);
    expect(useSavingsGoalsStore.getState().byId.trip?.deleted).toBe(false);
    const id = plans()[0]?.id;
    if (!id) throw new Error('Expected the saved contribution.');
    await removeSavingsPlan(id);
    await removeSavingsGoal('trip');
    expect(useSavingsGoalsStore.getState().byId.trip?.deleted).toBe(true);
  });

  it('retains the reservation and reports an unavailable goal', async () => {
    await saveSavingsPlan(details);
    useSavingsGoalsStore.setState({ byId: {} });
    const lines = getGoalSavingsForPeriod('dec4');
    expect(lines[0]).toMatchObject({ plannedCents: 2000, pendingCents: 2000 });
    expect(lines[0]?.error).toMatch(/goal/i);
  });

  it.each([
    [{ amountCents: -1 }, /amount/i],
    [{ amountCents: 1.5 }, /amount/i],
    [{ date: '2026-02-30' }, /date/i],
    [{ date: '2027-01-01' }, /pay period/i],
    [{ periodId: 'missing' }, /pay period/i],
    [{ goalId: 'missing' }, /goal/i],
  ])('validates input without saving: %j', async (changes, message) => {
    expect(await saveSavingsPlan({ ...details, ...changes })).toMatch(message);
    expect(plans()).toEqual([]);
    expect(balance()).toBe(5000);
  });

  it('rolls back plan, ledger, outbox, balance, and stores together on failure', async () => {
    const database = getDatabase();
    const failSave = () => {
      throw new Error('Storage full');
    };
    database.savingsGoals.hook('updating', failSave);
    try {
      await expect(saveSavingsPlan({ ...details, isTransferred: true })).rejects.toThrow(
        'Storage full',
      );
      expect(plans()).toEqual([]);
      expect(await database.savingsPlans.count()).toBe(0);
      expect(await database.savingsActivity.count()).toBe(0);
      expect(balance()).toBe(5000);
      expect((await database.outbox.toArray()).map((row) => row.entity)).toEqual(['savingsGoals']);
    } finally {
      database.savingsGoals.hook('updating').unsubscribe(failSave);
    }
  });
});
