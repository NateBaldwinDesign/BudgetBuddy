import { describe, expect, it } from 'vitest';
import { validateCategoryName } from './validateCategoryName';

const existing = [
  { id: 'c1', name: 'Gas' },
  { id: 'c2', name: 'Groceries' },
];

describe('validateCategoryName', () => {
  it.each([
    ['Pets', undefined, null],
    ['  ', undefined, 'Please add a name'],
    ['gas', undefined, 'There’s already a category called “gas”'],
    [' Gas ', 'c1', null],
    ['x'.repeat(41), undefined, 'Please use 40 characters or fewer'],
  ])('"%s" (editing %s) → %s', (name, currentId, expected) => {
    expect(validateCategoryName(name, existing, currentId)).toBe(expected);
  });

  it('names the kind of thing that already exists', () => {
    expect(validateCategoryName('gas', existing, undefined, 'allowance')).toBe(
      'There’s already an allowance called “gas”',
    );
  });
});
