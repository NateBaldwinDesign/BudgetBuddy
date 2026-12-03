import { describe, expect, it } from 'vitest';
import { sortCategoriesByUse } from './sortCategoriesByUse';

const row = { deleted: false, archived: false };
const categories = [
  { ...row, id: 'a', name: 'Faith' },
  { ...row, id: 'b', name: 'Gas' },
  { ...row, id: 'c', name: 'Groceries' },
  { ...row, id: 'd', name: 'Old', archived: true },
];
const purchase = (categoryId: string, deleted = false) => ({ categoryId, deleted });

describe('sortCategoriesByUse', () => {
  it('puts the most-used categories first and keeps the rest in their usual order', () => {
    const purchases = [purchase('c'), purchase('c'), purchase('b'), purchase('a', true)];
    expect(sortCategoriesByUse(categories, purchases).map((category) => category.id)).toEqual([
      'c',
      'b',
      'a',
    ]);
  });
});
