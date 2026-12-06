import { describe, expect, it } from 'vitest';
import { compareSheetToApp } from './compareSheetToApp';
import type { SheetBillRow } from './parseSheetCheckRows';

const sheetRow = (company: string, extra: Partial<SheetBillRow> = {}): SheetBillRow => ({
  dueDate: '2026-12-10',
  autoPay: false,
  amountCents: 7500,
  company,
  categoryName: '',
  isPaid: false,
  ...extra,
});
const appBill = (id: string, name: string, extra = {}) => ({
  id,
  itemId: id,
  name,
  dueDate: '2026-12-10',
  plannedAmountCents: 7500,
  actualAmountCents: null,
  isPaid: false,
  deleted: false,
  ...extra,
});

describe('compareSheetToApp', () => {
  it('sorts bills into matches, different, only in the sheet, and only in the app', () => {
    const result = compareSheetToApp({
      sheetRows: [
        sheetRow('Comcast'),
        sheetRow('rent', { amountCents: 120000, isPaid: true, autoPay: true }),
        sheetRow('Gym'),
      ],
      occurrences: [
        appBill('net', 'Comcast'),
        appBill('rent', 'Rent', { plannedAmountCents: 110000, dueDate: '2026-12-15' }),
        appBill('phone', 'Verizon'),
      ],
      autoPayItemIds: new Set(),
    });
    expect(result.matches.map((pair) => pair.app.id)).toEqual(['net']);
    expect(result.different).toHaveLength(1);
    expect(result.different[0]?.differences).toEqual([
      { field: 'Amount', sheet: '$1,200.00', app: '$1,100.00' },
      { field: 'Due date', sheet: 'Dec 10', app: 'Dec 15' },
      { field: 'Paid', sheet: 'Yes', app: 'No' },
      { field: 'Auto-pay', sheet: 'Yes', app: 'No' },
    ]);
    expect(result.onlyInSheet.map((row) => row.company)).toEqual(['Gym']);
    expect(result.onlyInApp.map((occurrence) => occurrence.id)).toEqual(['phone']);
  });

  it('uses the due date to pair bills with the same name', () => {
    const result = compareSheetToApp({
      sheetRows: [sheetRow('Water', { dueDate: '2026-12-20' })],
      occurrences: [appBill('w1', 'Water'), appBill('w2', 'Water', { dueDate: '2026-12-20' })],
      autoPayItemIds: new Set(),
    });
    expect(result.matches.map((pair) => pair.app.id)).toEqual(['w2']);
    expect(result.onlyInApp.map((occurrence) => occurrence.id)).toEqual(['w1']);
  });

  it('pairs a shorter name with a longer one when nothing matches exactly', () => {
    const result = compareSheetToApp({
      sheetRows: [sheetRow('Verizon')],
      occurrences: [appBill('phone', 'Verizon Wireless')],
      autoPayItemIds: new Set(),
    });
    expect(result.matches).toHaveLength(1);
  });

  it('uses the actual amount and auto-pay setting from the app, and skips removed bills', () => {
    const result = compareSheetToApp({
      sheetRows: [sheetRow('Power', { amountCents: 9000, autoPay: true })],
      occurrences: [
        appBill('power', 'Power', { actualAmountCents: 9000 }),
        appBill('old', 'Old', { deleted: true }),
      ],
      autoPayItemIds: new Set(['power']),
    });
    expect(result.matches).toHaveLength(1);
    expect(result.onlyInApp).toEqual([]);
  });
});
