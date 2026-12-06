import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  useAllowancesStore,
  useBillOccurrencesStore,
  useBillsStore,
  useCategoriesStore,
  useDebtsStore,
} from '../../data/stores/entityStores';
import { CategoriesPage } from './CategoriesPage';

const meta = {
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
};
const category = (id: string, name: string) => ({ ...meta, id, name, archived: false });

describe('CategoriesPage', () => {
  beforeEach(() => {
    useCategoriesStore.setState({
      byId: {
        car: category('car', 'Car'),
        cards: category('cards', 'Credit cards'),
        pets: category('pets', 'Pets'),
      },
      status: 'ready',
    });
    useBillsStore.setState({ byId: { b1: { ...meta, id: 'b1', categoryId: 'car' } as never } });
    useDebtsStore.setState({ byId: {} });
    useBillOccurrencesStore.setState({ byId: {} });
    useAllowancesStore.setState({
      byId: {
        a1: {
          ...meta,
          id: 'a1',
          name: 'Card paydown',
          categoryId: 'cards',
          flexible: false,
          frequency: 'paycheck',
          monthPaycheck: 'split',
          archived: false,
        },
      },
    });
  });

  it('lists categories, marking ones used by bills, debts, or allowances', () => {
    render(<CategoriesPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Categories' })).toBeInTheDocument();
    const rows = within(screen.getByRole('list', { name: 'Categories' }))
      .getAllByRole('listitem')
      .map((row) => row.textContent);
    expect(rows).toEqual(['CarIn use', 'Credit cardsIn use', 'Pets']);
  });

  it('adds a category', async () => {
    const save = vi.fn();
    useCategoriesStore.setState({ save });
    const user = userEvent.setup();
    render(<CategoriesPage />);
    await user.click(screen.getByRole('button', { name: 'Add a category' }));
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Home');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Home', archived: false }));
  });

  it('searches categories', async () => {
    const user = userEvent.setup();
    render(<CategoriesPage />);
    await user.type(screen.getByRole('searchbox', { name: 'Search categories' }), 'pe');
    expect(
      within(screen.getByRole('list', { name: 'Categories' })).getAllByRole('listitem'),
    ).toHaveLength(1);
    expect(screen.getByText('Showing 1 of 3')).toBeInTheDocument();
  });
});
