import { beforeEach, describe, expect, it } from 'vitest';
import {
  addSavingsActivity,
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
