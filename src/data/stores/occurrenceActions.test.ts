import { beforeEach, describe, expect, it } from 'vitest';
import type { EntityInput } from '../schemas';
import { PAID_BY_AUTO, PAID_BY_UNDONE } from '../../functions/listAutoPayDue';
import { saveBill } from './billActions';
import {
  useBillOccurrencesStore,
  useBillsStore,
  useIncomeEntriesStore,
  useIncomeSourcesStore,
  usePayPeriodsStore,
  useSettingsStore,
} from './entityStores';
import {
  applyAutoPay,
  markOccurrencePaid,
  markOccurrenceUnpaid,
  moveOccurrence,
  markPaidByPeriod,
  moveOccurrenceToPeriod,
  saveOccurrenceDetails,
} from './occurrenceActions';
import { fillUpcoming } from './payPeriodActions';

const TODAY = '2026-12-12';
const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const internet: EntityInput<'bills'> = {
  id: 'net',
  name: 'Internet',
  type: 'bill',
  categoryId: 'cat-internet',
  amountKind: 'fixed',
  amountCents: 7500,
  autoPay: true,
  graceDays: 0,
  schedule: { kind: 'monthlyOnDay', day: 10 },
  endDate: null,
  notes: '',
  active: true,
};
const occurrence = (id: string) => useBillOccurrencesStore.getState().byId[id];

beforeEach(async () => {
  localStorage.setItem('budget-buddy.user-email', 'kate@example.com');
  usePayPeriodsStore.setState({ byId: {} });
  useIncomeEntriesStore.setState({ byId: {} });
  useIncomeSourcesStore.setState({ byId: {} });
  useBillsStore.setState({ byId: {} });
  useBillOccurrencesStore.setState({ byId: {} });
  useSettingsStore.setState({
    byId: { anchorPayday: { ...meta, id: 'anchorPayday', value: '2026-12-04' } },
  });
  await fillUpcoming(TODAY);
  await saveBill(internet, undefined, TODAY);
});

describe('markOccurrencePaid / markOccurrenceUnpaid', () => {
  it('records who paid it, when, and the actual amount', async () => {
    await markOccurrencePaid('net_2027-01-10', { actualAmountCents: 8100 }, TODAY);
    expect(occurrence('net_2027-01-10')).toMatchObject({
      isPaid: true,
      paidDate: TODAY,
      paidBy: 'kate@example.com',
      actualAmountCents: 8100,
    });
  });

  it('un-marking clears the paid date and remembers it was undone', async () => {
    await markOccurrencePaid('net_2027-01-10', {}, TODAY);
    await markOccurrenceUnpaid('net_2027-01-10');
    expect(occurrence('net_2027-01-10')).toMatchObject({
      isPaid: false,
      paidDate: null,
      paidBy: PAID_BY_UNDONE,
    });
  });
});

describe('applyAutoPay', () => {
  it('marks due auto-pay bills paid on their due date, only once', async () => {
    const paid = await applyAutoPay(TODAY);
    expect(paid.map((row) => row.id)).toEqual(['net_2026-12-10']);
    expect(occurrence('net_2026-12-10')).toMatchObject({
      isPaid: true,
      paidBy: PAID_BY_AUTO,
      paidDate: '2026-12-10',
    });
    expect(occurrence('net_2027-01-10')?.isPaid).toBe(false);
    expect(await applyAutoPay(TODAY)).toEqual([]);
  });

  it('does not mark a bill paid again after someone undoes it', async () => {
    await applyAutoPay(TODAY);
    await markOccurrenceUnpaid('net_2026-12-10');
    expect(await applyAutoPay(TODAY)).toEqual([]);
    expect(occurrence('net_2026-12-10')?.isPaid).toBe(false);
  });

  it('skips bills without auto-pay', async () => {
    await saveBill({ ...internet, autoPay: false }, { updateFuture: true }, TODAY);
    expect(await applyAutoPay(TODAY)).toEqual([]);
  });
});

describe('moveOccurrence', () => {
  it('moves one bill to the pay period holding the new date and locks it there', async () => {
    expect(await moveOccurrence('net_2027-01-10', '2026-12-28')).toBeNull();
    expect(occurrence('net_2027-01-10')).toMatchObject({
      dueDate: '2026-12-28',
      originalDueDate: '2027-01-10',
      periodId: 'pay-2026-12-18',
      locked: true,
    });
    expect(useBillsStore.getState().byId.net?.schedule).toEqual({ kind: 'monthlyOnDay', day: 10 });
    expect(occurrence('net_2027-02-10')?.dueDate).toBe('2027-02-10');
  });

  it('refuses a date outside every pay period', async () => {
    expect(await moveOccurrence('net_2027-01-10', '2030-01-01')).toMatch(/pay period/);
    expect(occurrence('net_2027-01-10')?.dueDate).toBe('2027-01-10');
  });
});

describe('moveOccurrenceToPeriod', () => {
  it('moves one bill to another paycheck, keeps its due date, and locks it there', async () => {
    expect(await moveOccurrenceToPeriod('net_2027-01-10', 'pay-2026-12-18')).toBeNull();
    expect(occurrence('net_2027-01-10')).toMatchObject({
      dueDate: '2027-01-10',
      periodId: 'pay-2026-12-18',
      locked: true,
    });
  });

  it('drops a planned payoff, since that was only for the old paycheck', async () => {
    const row = occurrence('net_2027-01-10');
    if (!row) throw new Error('missing');
    await useBillOccurrencesStore.getState().save({ ...row, plannedPayoff: true });
    await moveOccurrenceToPeriod('net_2027-01-10', 'pay-2026-12-18');
    expect(occurrence('net_2027-01-10')?.plannedPayoff).toBe(false);
  });

  it('refuses to move a paid bill', async () => {
    await markOccurrencePaid('net_2027-01-10', {}, TODAY);
    const before = occurrence('net_2027-01-10')?.periodId;
    expect(await moveOccurrenceToPeriod('net_2027-01-10', 'pay-2026-12-18')).toMatch(/paid/);
    expect(occurrence('net_2027-01-10')?.periodId).toBe(before);
  });

  it('refuses a paycheck that does not exist', async () => {
    expect(await moveOccurrenceToPeriod('net_2027-01-10', 'pay-1999-01-01')).toMatch(/paycheck/);
  });
});

describe('markPaidByPeriod', () => {
  it('moves a bill to an earlier paycheck and marks it paid on that paycheck’s last day', async () => {
    localStorage.setItem('budget-buddy.user-email', 'kate@example.com');
    expect(await markPaidByPeriod('net_2027-01-10', 'pay-2026-12-18')).toBeNull();
    expect(occurrence('net_2027-01-10')).toMatchObject({
      dueDate: '2027-01-10',
      periodId: 'pay-2026-12-18',
      locked: true,
      isPaid: true,
      paidDate: '2026-12-31',
      paidBy: 'kate@example.com',
    });
  });

  it('works on a bill already marked paid, keeping who paid it', async () => {
    await markOccurrencePaid('net_2027-01-10', {}, TODAY);
    const paidBy = occurrence('net_2027-01-10')?.paidBy;
    expect(await markPaidByPeriod('net_2027-01-10', 'pay-2026-12-18')).toBeNull();
    expect(occurrence('net_2027-01-10')).toMatchObject({
      periodId: 'pay-2026-12-18',
      isPaid: true,
      paidBy,
    });
  });

  it('refuses a paycheck that does not exist', async () => {
    expect(await markPaidByPeriod('net_2027-01-10', 'pay-1999-01-01')).toMatch(/paycheck/);
    expect(occurrence('net_2027-01-10')?.isPaid).toBe(false);
  });
});

describe('saveOccurrenceDetails', () => {
  it('saves payment details, notes, and a new date together', async () => {
    const problem = await saveOccurrenceDetails(
      'net_2027-01-10',
      {
        isPaid: true,
        actualAmountCents: 7900,
        paidDate: '2027-01-02',
        dueDate: '2027-01-03',
        notes: 'Company moved it',
        plannedPayoff: false,
      },
      TODAY,
    );
    expect(problem).toBeNull();
    expect(occurrence('net_2027-01-10')).toMatchObject({
      isPaid: true,
      actualAmountCents: 7900,
      paidDate: '2027-01-02',
      dueDate: '2027-01-03',
      periodId: 'pay-2027-01-01',
      locked: true,
      notes: 'Company moved it',
    });
  });

  it('saves a planned payoff for this paycheck', async () => {
    await saveOccurrenceDetails(
      'net_2027-01-10',
      {
        isPaid: false,
        actualAmountCents: null,
        paidDate: null,
        dueDate: '2027-01-10',
        notes: '',
        plannedPayoff: true,
      },
      TODAY,
    );
    expect(occurrence('net_2027-01-10')?.plannedPayoff).toBe(true);
  });
});
