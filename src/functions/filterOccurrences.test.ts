import { describe, expect, it } from 'vitest';
import {
  countOccurrencesByFilter,
  filterOccurrences,
  narrowOccurrences,
} from './filterOccurrences';

const rows = [
  { id: 'a', itemId: 'net', isPaid: true },
  { id: 'b', itemId: 'phone', isPaid: false },
  { id: 'c', itemId: 'trash', isPaid: false },
];
const autoPay = new Set(['net', 'trash']);
const ids = (list: { id: string }[]) => list.map((row) => row.id);

describe('filterOccurrences', () => {
  it('keeps everything for "all"', () => {
    expect(ids(filterOccurrences(rows, 'all', autoPay))).toEqual(['a', 'b', 'c']);
  });
  it('keeps unpaid, paid, or auto-pay bills', () => {
    expect(ids(filterOccurrences(rows, 'unpaid', autoPay))).toEqual(['b', 'c']);
    expect(ids(filterOccurrences(rows, 'paid', autoPay))).toEqual(['a']);
    expect(ids(filterOccurrences(rows, 'autoPay', autoPay))).toEqual(['a', 'c']);
  });
  it('keeps manual-pay bills (the ones without auto-pay)', () => {
    expect(ids(filterOccurrences(rows, 'manualPay', autoPay))).toEqual(['b']);
  });
  it('counts each filter', () => {
    expect(countOccurrencesByFilter(rows, autoPay)).toEqual({
      all: 3,
      unpaid: 2,
      paid: 1,
      autoPay: 2,
      manualPay: 1,
    });
  });
});

describe('narrowOccurrences', () => {
  const bills = [
    { id: 'a', name: 'Verizon', categoryId: 'phone', notes: '' },
    { id: 'b', name: 'Rocky Mountain Power', categoryId: 'utilities', notes: 'electric' },
    { id: 'c', name: 'Dominion', categoryId: 'utilities', notes: '' },
  ];
  const categoryName = (id: string) => ({ phone: 'Phone', utilities: 'Utilities' })[id];

  it.each([
    ['', 'all', ['a', 'b', 'c']],
    ['verizon', 'all', ['a']],
    ['ELECTRIC', 'all', ['b']],
    ['utilities', 'all', ['b', 'c']],
    ['', 'utilities', ['b', 'c']],
    ['power', 'phone', []],
  ])('search "%s" in category %s → %j', (search, categoryId, expected) => {
    expect(ids(narrowOccurrences(bills, { search, categoryId }, categoryName))).toEqual(expected);
  });
});
