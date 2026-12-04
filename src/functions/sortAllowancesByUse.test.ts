import { describe, expect, it } from 'vitest';
import { sortAllowancesByUse } from './sortAllowancesByUse';

const row = { deleted: false, archived: false };
const allowances = [
  { ...row, id: 'a', name: 'Faith' },
  { ...row, id: 'b', name: 'Gas' },
  { ...row, id: 'c', name: 'Groceries' },
  { ...row, id: 'd', name: 'Old', archived: true },
];
const purchase = (allowanceId: string, deleted = false) => ({ allowanceId, deleted });

describe('sortAllowancesByUse', () => {
  it('puts the most-used allowances first and keeps the rest in their usual order', () => {
    const purchases = [purchase('c'), purchase('c'), purchase('b'), purchase('a', true)];
    expect(sortAllowancesByUse(allowances, purchases).map((allowance) => allowance.id)).toEqual([
      'c',
      'b',
      'a',
    ]);
  });
});
