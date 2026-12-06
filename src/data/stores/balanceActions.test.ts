import { beforeEach, describe, expect, it } from 'vitest';
import { findPeriodForDate } from '../../functions/findPeriodForDate';
import type { EntityInput } from '../schemas';
import { applyBalanceMoves, suggestBillBalance } from './balanceActions';
import { saveBill } from './billActions';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useDebtsStore,
  useIncomeEntriesStore,
  useIncomeSourcesStore,
  usePayPeriodsStore,
  useSettingsStore,
} from './entityStores';
import { listPeriods } from './listPeriods';
import { markOccurrencePaid } from './occurrenceActions';
import { fillUpcoming } from './payPeriodActions';

const TODAY = '2026-12-12';
const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const bill = (
  id: string,
  amountCents: number,
  day: number,
  extra: Partial<EntityInput<'bills'>> = {},
): EntityInput<'bills'> => ({
  id,
  name: id,
  type: 'bill',
  categoryId: 'cat-misc',
  amountKind: 'fixed',
  amountCents,
  autoPay: false,
  graceDays: 0,
  schedule: { kind: 'monthlyOnDay', day },
  endDate: null,
  notes: '',
  active: true,
  ...extra,
});
const periodFor = (date: string) => findPeriodForDate(date, listPeriods())?.id;
const occurrence = (id: string) => useBillOccurrencesStore.getState().byId[id];

beforeEach(async () => {
  localStorage.setItem('budget-buddy.user-email', 'kate@example.com');
  usePayPeriodsStore.setState({ byId: {} });
  useIncomeEntriesStore.setState({ byId: {} });
  useIncomeSourcesStore.setState({ byId: {} });
  useBillsStore.setState({ byId: {} });
  useDebtsStore.setState({ byId: {} });
  useBillOccurrencesStore.setState({ byId: {} });
  useSettingsStore.setState({
    byId: { anchorPayday: { ...meta, id: 'anchorPayday', value: '2026-12-04' } },
  });
  await fillUpcoming(TODAY);
  await saveBill(bill('Mortgage', 150000, 1), undefined, TODAY);
  await saveBill(bill('Internet', 7500, 10, { graceDays: 3 }), undefined, TODAY);
});

describe('suggestBillBalance', () => {
  it('suggests paying the big bill from an earlier paycheck', () => {
    const { moves, before } = suggestBillBalance(TODAY);
    expect(before.map((total) => total.startDate)).toEqual([
      '2026-12-04',
      '2026-12-18',
      '2027-01-01',
      '2027-01-15',
      '2027-01-29',
      '2027-02-12',
    ]);
    expect(moves).toContainEqual(
      expect.objectContaining({
        itemId: 'Mortgage_2027-01-01',
        fromPeriodId: periodFor('2027-01-01'),
        toPeriodId: periodFor('2026-12-18'),
      }),
    );
  });

  it('respects our balancing window setting', () => {
    useSettingsStore.setState((state) => ({
      byId: { ...state.byId, balancingWindow: { ...meta, id: 'balancingWindow', value: '0' } },
    }));
    const { moves, before } = suggestBillBalance(TODAY);
    const startOf = (periodId: string) =>
      before.find((total) => total.periodId === periodId)?.startDate ?? '';
    const earlyMoves = moves.filter(
      (move) => startOf(move.toPeriodId) < startOf(move.fromPeriodId),
    );
    expect(earlyMoves).toEqual([]);
  });

  it('leaves out bills planned to be paid off', async () => {
    const id = 'Mortgage_2027-01-01';
    const row = occurrence(id);
    if (!row) throw new Error('missing');
    await useBillOccurrencesStore.getState().save({ ...row, plannedPayoff: true });
    const { moves, before } = suggestBillBalance(TODAY);
    expect(moves.map((move) => move.itemId)).not.toContain(id);
    expect(before.reduce((sum, total) => sum + total.totalCents, 0)).toBe(150000 + 7500 * 3);
  });

  it('leaves out planned expenses and paid bills', async () => {
    await saveBill(
      bill('Trip', 90000, 5, { type: 'plannedExpense', endDate: '2027-01-05' }),
      undefined,
      TODAY,
    );
    await markOccurrencePaid('Mortgage_2027-01-01', {}, TODAY);
    const { moves, before } = suggestBillBalance(TODAY);
    const movedIds = moves.map((move) => move.itemId);
    expect(movedIds).toContain('Internet_2027-01-10');
    expect(movedIds).not.toContain('Mortgage_2027-01-01');
    expect(movedIds.some((id) => id.startsWith('Trip'))).toBe(false);
    expect(before.reduce((sum, total) => sum + total.totalCents, 0)).toBe(150000 * 2 + 7500 * 3);
  });
});

describe('applyBalanceMoves', () => {
  it('moves each chosen bill to its new paycheck and locks it, keeping its due date', async () => {
    const { moves } = suggestBillBalance(TODAY);
    await applyBalanceMoves(moves);
    expect(occurrence('Mortgage_2027-01-01')).toMatchObject({
      dueDate: '2027-01-01',
      periodId: periodFor('2026-12-18'),
      locked: true,
    });
  });

  it('skips a bill that was paid since the suggestion', async () => {
    const { moves } = suggestBillBalance(TODAY);
    await markOccurrencePaid('Mortgage_2027-01-01', {}, TODAY);
    await applyBalanceMoves(moves);
    expect(occurrence('Mortgage_2027-01-01')?.periodId).toBe(periodFor('2027-01-01'));
  });
});
