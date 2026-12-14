import { describe, expect, it } from 'vitest';
import { matchBankToApp } from './matchBankToApp';
import type { BankRow } from './parseChaseCheckingCsv';

const bank = (date: string, amountCents: number, description = 'Store'): BankRow => ({
  date,
  description,
  amountCents,
  type: amountCents < 0 ? 'DEBIT_CARD' : 'ACH_CREDIT',
  isTransfer: false,
  balanceCents: null,
});
const purchase = (id: string, date: string, amountCents: number, merchant = '') => ({
  id,
  date,
  amountCents,
  merchant,
  note: '',
});
const bill = (
  id: string,
  name: string,
  dueDate: string,
  plannedAmountCents: number,
  paid = false,
) => ({
  id,
  name,
  dueDate,
  plannedAmountCents,
  actualAmountCents: null,
  isPaid: paid,
  paidDate: paid ? dueDate : null,
});
const income = (id: string, date: string, expectedCents: number, received = false) => ({
  id,
  name: 'Paycheck',
  date,
  expectedCents,
  actualCents: null,
  isReceived: received,
});
const empty = { purchases: [], bills: [], incomeEntries: [] };

describe('matchBankToApp', () => {
  it('matches a purchase with the same amount made up to 5 days before it posted', () => {
    const coffee = purchase('p1', '2026-12-05', 450);
    const result = matchBankToApp({
      ...empty,
      bankRows: [bank('2026-12-08', -450)],
      purchases: [coffee],
    });
    expect(result.matched).toEqual([
      { bank: bank('2026-12-08', -450), app: { kind: 'purchase', item: coffee } },
    ]);
    expect(result.onlyInBank).toEqual([]);
  });

  it('lists bank spending with no matching purchase as only in the bank', () => {
    const result = matchBankToApp({
      ...empty,
      bankRows: [bank('2026-12-08', -450)],
      purchases: [purchase('p1', '2026-12-01', 450), purchase('p2', '2026-12-08', 451)],
    });
    expect(result.onlyInBank).toEqual([bank('2026-12-08', -450)]);
  });

  it('suggests a rounded purchase without treating it as another missing entry', () => {
    const walmart = purchase('walmart', '2026-12-06', 16000, 'Walmart');
    const row = bank('2026-12-07', -16036, 'Walmart AR');
    const result = matchBankToApp({ ...empty, bankRows: [row], purchases: [walmart] });

    expect(result.possible).toEqual([
      { bank: row, app: { kind: 'purchase', item: walmart }, reason: 'amountDiffers' },
    ]);
    expect(result.matched).toEqual([]);
    expect(result.onlyInBank).toEqual([]);
    expect(result.notInBankYet).toEqual([]);
  });

  it.each([
    { merchant: 'Walmart', amountCents: 15936, date: '2026-12-02', isPossible: true },
    { merchant: 'Walmart', amountCents: 16136, date: '2026-12-08', isPossible: true },
    { merchant: 'Walmart', amountCents: 15935, date: '2026-12-07', isPossible: false },
    { merchant: 'Walmart', amountCents: 16137, date: '2026-12-07', isPossible: false },
    { merchant: 'Target', amountCents: 16000, date: '2026-12-07', isPossible: false },
    { merchant: '', amountCents: 16000, date: '2026-12-07', isPossible: false },
    { merchant: 'Walmart', amountCents: 16000, date: '2026-12-01', isPossible: false },
    { merchant: 'Walmart', amountCents: 16000, date: '2026-12-09', isPossible: false },
  ])(
    'bounds purchase suggestions by merchant, cents, and date: $merchant $amountCents $date',
    ({ merchant, amountCents, date, isPossible }) => {
      const row = bank('2026-12-07', -16036, 'Walmart AR');
      const result = matchBankToApp({
        ...empty,
        bankRows: [row],
        purchases: [purchase('p1', date, amountCents, merchant)],
      });
      expect(result.possible).toHaveLength(isPossible ? 1 : 0);
      expect(result.onlyInBank).toHaveLength(isPossible ? 0 : 1);
    },
  );

  it('reserves an exact purchase match before considering rounded amounts', () => {
    const row = bank('2026-12-07', -16036, 'Walmart AR');
    const exact = bank('2026-12-08', -16000, 'Walmart AR');
    const result = matchBankToApp({
      ...empty,
      bankRows: [row, exact],
      purchases: [purchase('p1', '2026-12-06', 16000, 'Walmart')],
    });
    expect(result.matched.map(({ bank }) => bank)).toEqual([exact]);
    expect(result.possible).toEqual([]);
    expect(result.onlyInBank).toEqual([row]);
  });

  it('uses the closer amount to break a date tie and suggests a purchase only once', () => {
    const row = bank('2026-12-07', -16036, 'Walmart AR');
    const result = matchBankToApp({
      ...empty,
      bankRows: [row, row, row],
      purchases: [
        purchase('farther', '2026-12-06', 15950, 'Walmart'),
        purchase('closer', '2026-12-06', 16000, 'Walmart'),
      ],
    });
    expect(result.possible.map(({ app }) => app.item.id)).toEqual(['closer', 'farther']);
    expect(result.onlyInBank).toHaveLength(1);
  });

  it('matches each app item once, closest date first', () => {
    const near = purchase('near', '2026-12-07', 500);
    const far = purchase('far', '2026-12-04', 500);
    const result = matchBankToApp({
      ...empty,
      bankRows: [bank('2026-12-08', -500), bank('2026-12-08', -500), bank('2026-12-08', -500)],
      purchases: [far, near],
    });
    expect(result.matched.map(({ app }) => app.item.id)).toEqual(['near', 'far']);
    expect(result.onlyInBank).toHaveLength(1);
  });

  it('matches a paid bill by amount near its paid date', () => {
    const phone = bill('b1', 'Phone', '2026-12-05', 8000, true);
    const result = matchBankToApp({
      ...empty,
      bankRows: [bank('2026-12-07', -8000)],
      bills: [phone],
    });
    expect(result.matched).toEqual([
      { bank: bank('2026-12-07', -8000), app: { kind: 'bill', item: phone } },
    ]);
  });

  it('calls an unpaid bill with the same amount a possible match: not marked paid', () => {
    const phone = bill('b1', 'Phone', '2026-12-05', 8000);
    const result = matchBankToApp({
      ...empty,
      bankRows: [bank('2026-12-06', -8000)],
      bills: [phone],
    });
    expect(result.possible).toEqual([
      {
        bank: bank('2026-12-06', -8000),
        app: { kind: 'bill', item: phone },
        reason: 'notMarkedPaid',
      },
    ]);
  });

  it('calls a bill with a similar name but a different amount a possible match: amount differs', () => {
    const power = bill('b1', 'Arizona Power', '2026-12-05', 10000, true);
    const row = bank('2026-12-06', -11234, 'Arizona Public Servic AZ');
    const result = matchBankToApp({ ...empty, bankRows: [row], bills: [power] });
    expect(result.possible).toEqual([
      { bank: row, app: { kind: 'bill', item: power }, reason: 'amountDiffers' },
    ]);
    expect(result.notInBankYet).toEqual([]);
  });

  it('matches received money and flags expected money not marked received', () => {
    const received = income('i1', '2026-12-05', 250000, true);
    const expected = income('i2', '2026-12-12', 250000);
    const result = matchBankToApp({
      ...empty,
      bankRows: [bank('2026-12-05', 250000), bank('2026-12-12', 250000)],
      incomeEntries: [received, expected],
    });
    expect(result.matched.map(({ app }) => app.item.id)).toEqual(['i1']);
    expect(result.possible).toEqual([
      {
        bank: bank('2026-12-12', 250000),
        app: { kind: 'income', item: expected },
        reason: 'notMarkedReceived',
      },
    ]);
  });

  it('calls money in within 10% of an expected payment a possible match, even with no shared words', () => {
    const near = bank('2026-12-05', 248712, 'Acme Payroll');
    const far = bank('2026-12-05', 200000, 'Acme Payroll');
    expect(
      matchBankToApp({
        ...empty,
        bankRows: [near],
        incomeEntries: [income('pay', '2026-12-05', 250000)],
      }).possible,
    ).toEqual([
      {
        bank: near,
        app: { kind: 'income', item: expect.objectContaining({ id: 'pay' }) },
        reason: 'notMarkedReceived',
      },
    ]);
    expect(
      matchBankToApp({
        ...empty,
        bankRows: [far],
        incomeEntries: [income('pay', '2026-12-05', 250000)],
      }).onlyInBank,
    ).toEqual([far]);
  });

  it('lists counted items from the first bank date on with no bank match as not in the bank yet', () => {
    const before = purchase('before', '2026-11-20', 100);
    const pending = purchase('pending', '2026-12-09', 2000);
    const paid = bill('paid', 'Water', '2026-12-04', 3000, true);
    const unpaid = bill('unpaid', 'Gas', '2026-12-04', 3000);
    const result = matchBankToApp({
      bankRows: [bank('2026-12-01', -999), bank('2026-12-08', -1)],
      purchases: [before, pending],
      bills: [paid, unpaid],
      incomeEntries: [income('later', '2026-12-10', 5000, true)],
    });
    expect(result.notInBankYet.map(({ item }) => item.id)).toEqual(['paid', 'pending', 'later']);
  });

  it('returns nothing to compare when the bank file is empty', () => {
    const result = matchBankToApp({
      ...empty,
      bankRows: [],
      purchases: [purchase('p', '2026-12-01', 1)],
    });
    expect(result).toEqual({ matched: [], possible: [], onlyInBank: [], notInBankYet: [] });
  });
});
