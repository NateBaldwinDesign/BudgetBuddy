import { beforeEach, describe, expect, it } from 'vitest';
import { archiveUnusedCategories, ensureDebtsCategory } from './categoryActions';
import { useBillsStore, useCategoriesStore } from './entityStores';

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const category = (id: string, name: string, extra = {}) => ({
  ...meta,
  id,
  name,
  archived: false,
  ...extra,
});
const categories = () => useCategoriesStore.getState().byId;

beforeEach(() => {
  useCategoriesStore.setState({ byId: {} });
  useBillsStore.setState({ byId: {} });
});

describe('ensureDebtsCategory', () => {
  it('reuses the Debts category, even when archived', async () => {
    useCategoriesStore.setState({ byId: { d: category('d', 'Debts', { archived: true }) } });
    expect(await ensureDebtsCategory()).toBe('d');
    expect(Object.keys(categories())).toEqual(['d']);
  });

  it('makes a hidden (archived) Debts category when there is none', async () => {
    const id = await ensureDebtsCategory();
    expect(categories()[id]).toMatchObject({ name: 'Debts', archived: true });
  });
});

describe('archiveUnusedCategories', () => {
  it('archives only categories no bill uses, and says how many', async () => {
    useCategoriesStore.setState({
      byId: {
        net: category('net', 'Internet'),
        food: category('food', 'Groceries'),
        gas: category('gas', 'Gas'),
        old: category('old', 'Old', { archived: true }),
        gone: category('gone', 'Gone', { deleted: true }),
      },
    });
    useBillsStore.setState({
      byId: {
        b1: { ...meta, id: 'b1', categoryId: 'net' },
        b2: { ...meta, id: 'b2', categoryId: 'gas', deleted: true },
      } as never,
    });
    expect(await archiveUnusedCategories()).toBe(2);
    expect(categories().net?.archived).toBe(false);
    expect(categories().food?.archived).toBe(true);
    expect(categories().gas?.archived).toBe(true);
  });
});
