import { describe, expect, it } from 'vitest';
import { listUsedCategoryIds } from './listUsedCategoryIds';

describe('listUsedCategoryIds', () => {
  it('collects categories from every group, ignoring removed rows', () => {
    const bills = [
      { categoryId: 'internet', deleted: false },
      { categoryId: 'old', deleted: true },
    ];
    const purchases = [{ categoryId: 'gas', deleted: false }];
    expect(listUsedCategoryIds(bills, purchases)).toEqual(new Set(['internet', 'gas']));
  });
});
