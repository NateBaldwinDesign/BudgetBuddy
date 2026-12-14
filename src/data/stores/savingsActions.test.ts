import { beforeEach, describe, expect, it } from 'vitest';
import {
  addSavingsActivity,
  markGoalSaved,
  markGoalUnsaved,
  removeMoneyLocation,
  removeSavingsGoal,
  saveMoneyLocation,
  saveSavingsGoal,
} from './savingsActions';
import {
  useMoneyLocationsStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
} from './entityStores';

const goal = (id: string) => useSavingsGoalsStore.getState().byId[id];

beforeEach(() => {
  localStorage.setItem('budget-buddy.user-email', 'kate@example.com');
  useSavingsGoalsStore.setState({ byId: {} });
  useSavingsActivityStore.setState({ byId: {} });
  useMoneyLocationsStore.setState({ byId: {} });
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
