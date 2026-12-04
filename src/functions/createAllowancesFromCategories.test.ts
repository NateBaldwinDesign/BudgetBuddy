import { describe, expect, it } from 'vitest';
import { createAllowancesFromCategories } from './createAllowancesFromCategories';

const category = (id: string, name: string, extra = {}) => ({
  id,
  name,
  archived: false,
  flexible: false,
  deleted: false,
  ...extra,
});

describe('createAllowancesFromCategories', () => {
  it('makes an allowance, with the same id and name, for each category used for spending', () => {
    const allowances = createAllowancesFromCategories(
      [
        category('groceries', 'Groceries'),
        category('dates', 'Date nights', { flexible: true, archived: true }),
        category('internet', 'Internet'),
        category('gas', 'Gas'),
      ],
      [{ allowanceId: 'groceries', deleted: false }],
      [{ allowanceId: 'gas', deleted: false }],
    );
    expect(allowances).toEqual([
      { id: 'dates', name: 'Date nights', categoryId: 'dates', flexible: true, archived: true },
      { id: 'gas', name: 'Gas', categoryId: 'gas', flexible: false, archived: false },
      {
        id: 'groceries',
        name: 'Groceries',
        categoryId: 'groceries',
        flexible: false,
        archived: false,
      },
    ]);
  });

  it('ignores deleted rows and spending that points at no category', () => {
    expect(
      createAllowancesFromCategories(
        [category('gas', 'Gas', { deleted: true }), category('fun', 'Fun')],
        [
          { allowanceId: 'fun', deleted: true },
          { allowanceId: 'missing', deleted: false },
        ],
        [{ allowanceId: 'gas', deleted: false }],
      ),
    ).toEqual([]);
  });
});
