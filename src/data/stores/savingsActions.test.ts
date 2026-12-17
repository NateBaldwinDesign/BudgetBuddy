import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as plainDates from '../../functions/plainDate';
import { PayPeriodSchema } from '../schemas';
import { getDatabase } from '../storage/database';
import { getGoalSavingsForPeriod } from './goalSavings';
import { totalGoalSavings } from '../../functions/planGoalSavings';
import {
  addSavingsActivity,
  markGoalSaved,
  markGoalUnsaved,
  removeMoneyLocation,
  removeSavingsGoal,
  saveMoneyLocation,
  saveSavingsGoal,
  saveSavingsTransfer,
} from './savingsActions';
import {
  useMoneyLocationsStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
  useSavingsPlansStore,
} from './entityStores';

const goal = (id: string) => useSavingsGoalsStore.getState().byId[id];

beforeEach(async () => {
  localStorage.setItem('budget-buddy.user-email', 'kate@example.com');
  useSavingsGoalsStore.setState({ byId: {} });
  useSavingsActivityStore.setState({ byId: {} });
  useMoneyLocationsStore.setState({ byId: {} });
  useSavingsPlansStore.setState({ byId: {} });
  await getDatabase().savingsPlans.clear();
});

const newGoal = () =>
  saveSavingsGoal({ name: 'Trip', balanceCents: 5000, targetCents: 100000, targetDate: null });

describe('savings goals', () => {
  it('adds and edits a goal', async () => {
    const id = await newGoal();
    await saveSavingsGoal({
      id,
      name: 'Beach trip',
      balanceCents: 5000,
      targetCents: 100000,
      targetDate: '2027-06-01',
    });
    expect(goal(id)).toMatchObject({ name: 'Beach trip', targetDate: '2027-06-01' });
  });

  it('adding and taking out money updates the balance and keeps a record', async () => {
    const id = await newGoal();
    await addSavingsActivity({ goalId: id, amountCents: 2500, date: '2026-12-10', note: 'Bakery' });
    await addSavingsActivity({ goalId: id, amountCents: -1000, date: '2026-12-11', note: '' });
    expect(goal(id)?.balanceCents).toBe(6500);
    expect(
      Object.values(useSavingsActivityStore.getState().byId).map((row) => row.amountCents),
    ).toEqual([2500, -1000]);
  });

  it('does not credit savings before a future deposit actually happens', async () => {
    const today = vi.spyOn(plainDates, 'todayPlainDate').mockReturnValue('2026-12-17');
    try {
      const id = await newGoal();
      const outbox = await getDatabase().outbox.toArray();
      await expect(
        addSavingsActivity({
          goalId: id,
          amountCents: 2500,
          date: '2027-01-01',
          note: '',
        }),
      ).rejects.toThrow(/future|happens/i);
      expect(goal(id)?.balanceCents).toBe(5000);
      expect(await getDatabase().outbox.toArray()).toEqual(outbox);
    } finally {
      today.mockRestore();
    }
  });

  it('removing a goal hides it', async () => {
    const id = await newGoal();
    await removeSavingsGoal(id);
    expect(goal(id)?.deleted).toBe(true);
  });
});

describe('saving toward a goal from a paycheck', () => {
  const activity = () =>
    Object.values(useSavingsActivityStore.getState().byId).filter((row) => !row.deleted);

  it('keeps the regular amount and how often', async () => {
    const id = await saveSavingsGoal({
      name: 'Trip',
      balanceCents: 0,
      targetCents: 100000,
      targetDate: null,
      regularAmountCents: 5000,
      frequency: 'month',
      monthPaycheck: 'first',
    });
    expect(goal(id)).toMatchObject({
      regularAmountCents: 5000,
      frequency: 'month',
      monthPaycheck: 'first',
    });
  });

  it('checking "Saved" records it once and adds it to the balance', async () => {
    const id = await newGoal();
    await markGoalSaved({ goalId: id, periodId: 'dec4', amountCents: 2000, date: '2026-12-05' });
    await markGoalSaved({ goalId: id, periodId: 'dec4', amountCents: 2000, date: '2026-12-05' });
    expect(goal(id)?.balanceCents).toBe(7000);
    expect(activity()).toEqual([
      expect.objectContaining({
        id: `goal_${id}_dec4`,
        amountCents: 2000,
        periodId: 'dec4',
        note: 'Saved from paycheck',
      }),
    ]);
  });

  it('changing the saved amount moves the balance by the difference', async () => {
    const id = await newGoal();
    await markGoalSaved({ goalId: id, periodId: 'dec4', amountCents: 2000, date: '2026-12-05' });
    await markGoalSaved({ goalId: id, periodId: 'dec4', amountCents: 3500, date: '2026-12-05' });
    expect(goal(id)?.balanceCents).toBe(8500);
    expect(activity().map((row) => row.amountCents)).toEqual([3500]);
  });

  it('unchecking takes it back out, and it can be saved again', async () => {
    const id = await newGoal();
    await markGoalSaved({ goalId: id, periodId: 'dec4', amountCents: 2000, date: '2026-12-05' });
    await markGoalUnsaved(id, 'dec4');
    expect(goal(id)?.balanceCents).toBe(5000);
    expect(activity()).toEqual([]);
    await markGoalSaved({ goalId: id, periodId: 'dec4', amountCents: 1000, date: '2026-12-06' });
    expect(goal(id)?.balanceCents).toBe(6000);
    expect(activity().map((row) => row.amountCents)).toEqual([1000]);
  });
});

describe('money locations', () => {
  it('adds, edits, and removes where our money is', async () => {
    const id = await saveMoneyLocation({ nickname: 'Checking', balanceCents: 120000 });
    await saveMoneyLocation({ id, nickname: 'Joint checking', balanceCents: 99000 });
    expect(useMoneyLocationsStore.getState().byId[id]).toMatchObject({
      nickname: 'Joint checking',
      balanceCents: 99000,
    });

    await removeMoneyLocation(id);
    expect(useMoneyLocationsStore.getState().byId[id]?.deleted).toBe(true);
  });
});

describe('transferring to savings from the purchase form', () => {
  beforeEach(async () => {
    const database = getDatabase();
    await database.savingsGoals.clear();
    await database.savingsActivity.clear();
    await database.outbox.clear();
    usePurchasesStore.setState({ byId: {} });
    const period = PayPeriodSchema.parse({
      id: 'dec4',
      updatedAt: '2026-12-01T00:00:00.000Z',
      updatedBy: 'kate@example.com',
      startDate: '2026-12-04',
      endDate: '2026-12-17',
    });
    usePayPeriodsStore.setState({ byId: { dec4: period } });
  });

  it('adds transfers to a goal and counts the saved total without creating purchases', async () => {
    const id = await newGoal();
    expect(
      await saveSavingsTransfer({
        goalId: id,
        amountCents: 2500,
        date: '2026-12-10',
        note: 'Extra savings',
      }),
    ).toBeNull();
    await saveSavingsTransfer({
      goalId: id,
      amountCents: 1000,
      date: '2026-12-11',
      note: '',
    });
    expect(goal(id)?.balanceCents).toBe(8500);
    expect(Object.values(usePurchasesStore.getState().byId)).toEqual([]);
    expect(Object.values(useSavingsActivityStore.getState().byId)).toEqual([
      expect.objectContaining({ goalId: id, amountCents: 3500, periodId: 'dec4' }),
    ]);
    expect(totalGoalSavings(getGoalSavingsForPeriod('dec4'), false)).toBe(3500);
    expect(totalGoalSavings(getGoalSavingsForPeriod('dec4'), true)).toBe(3500);
    expect(await getDatabase().savingsGoals.get(id)).toMatchObject({ balanceCents: 8500 });
    expect((await getDatabase().outbox.toArray()).map((entry) => entry.entity)).toEqual(
      expect.arrayContaining(['savingsGoals', 'savingsActivity']),
    );
  });

  it('adds to an already saved amount without charging the planned savings again', async () => {
    const id = await saveSavingsGoal({
      name: 'Trip',
      balanceCents: 0,
      targetCents: null,
      targetDate: null,
      regularAmountCents: 2000,
    });
    await markGoalSaved({ goalId: id, periodId: 'dec4', amountCents: 2000, date: '2026-12-05' });
    await saveSavingsTransfer({
      goalId: id,
      amountCents: 1000,
      date: '2026-12-10',
      note: '',
    });
    expect(goal(id)?.balanceCents).toBe(3000);
    expect(totalGoalSavings(getGoalSavingsForPeriod('dec4'), false)).toBe(3000);
  });

  it('uses the transferred amount instead of counting both the plan and the transfer', async () => {
    const id = await saveSavingsGoal({
      name: 'Trip',
      balanceCents: 0,
      targetCents: null,
      targetDate: null,
      regularAmountCents: 2000,
    });
    await saveSavingsTransfer({
      goalId: id,
      amountCents: 1000,
      date: '2026-12-10',
      note: 'Saved today',
    });
    expect(totalGoalSavings(getGoalSavingsForPeriod('dec4'), false)).toBe(1000);
    expect(Object.values(useSavingsActivityStore.getState().byId)[0]).toMatchObject({
      amountCents: 1000,
      date: '2026-12-10',
      note: 'Saved today',
    });
  });

  it.each([0, -100, 1.5, Number.NaN])('rejects invalid cents: %s', async (amountCents) => {
    const id = await newGoal();
    expect(
      await saveSavingsTransfer({ goalId: id, amountCents, date: '2026-12-10', note: '' }),
    ).toBe('Enter an amount greater than zero.');
    expect(goal(id)?.balanceCents).toBe(5000);
    expect(Object.values(useSavingsActivityStore.getState().byId)).toEqual([]);
  });

  it('rejects a date outside the paychecks or a goal that was removed', async () => {
    const id = await newGoal();
    expect(
      await saveSavingsTransfer({
        goalId: id,
        amountCents: 1000,
        date: '2026-12-20',
        note: '',
      }),
    ).toBe('Pick a date inside one of your pay periods.');
    await removeSavingsGoal(id);
    expect(
      await saveSavingsTransfer({
        goalId: id,
        amountCents: 1000,
        date: '2026-12-10',
        note: '',
      }),
    ).toBe('Pick an existing savings goal.');
    expect(Object.values(useSavingsActivityStore.getState().byId)).toEqual([]);
  });

  it('keeps both contributions when transfers are saved together', async () => {
    const id = await newGoal();
    await Promise.all(
      [2500, 1000].map((amountCents) =>
        saveSavingsTransfer({ goalId: id, amountCents, date: '2026-12-10', note: '' }),
      ),
    );
    expect(goal(id)?.balanceCents).toBe(8500);
    expect(totalGoalSavings(getGoalSavingsForPeriod('dec4'), false)).toBe(3500);
  });

  it('does not leave a partial transfer behind when saving fails', async () => {
    const id = await newGoal();
    const failSave = () => {
      throw new Error('Storage full');
    };
    getDatabase().savingsGoals.hook('updating', failSave);
    try {
      await expect(
        saveSavingsTransfer({
          goalId: id,
          amountCents: 1000,
          date: '2026-12-10',
          note: '',
        }),
      ).rejects.toThrow('Storage full');
      expect(goal(id)?.balanceCents).toBe(5000);
      expect(Object.values(useSavingsActivityStore.getState().byId)).toEqual([]);
      expect(await getDatabase().savingsActivity.count()).toBe(0);
      expect(await getDatabase().savingsGoals.get(id)).toMatchObject({ balanceCents: 5000 });
      expect(
        (await getDatabase().outbox.toArray()).filter((row) => row.entity === 'savingsActivity'),
      ).toEqual([]);
    } finally {
      getDatabase().savingsGoals.hook('updating').unsubscribe(failSave);
    }
  });
});
