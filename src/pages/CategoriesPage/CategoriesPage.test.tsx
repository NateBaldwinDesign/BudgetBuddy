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

const categoryActions = vi.hoisted(() => ({ archiveUnusedCategories: vi.fn() }));
vi.mock('../../data/stores/categoryActions', () => categoryActions);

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
          kind: 'regular',
          startDate: null,
          endDate: null,
          otherMoneyCents: 0,
          splitMode: 'dollars',
          archived: false,
        },
      },
    });
  });

  it('lists categories, marking ones still in use', () => {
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

  it('archives categories no bill uses, after asking', async () => {
    const user = userEvent.setup();
    render(<CategoriesPage />);
    await user.click(screen.getByRole('button', { name: 'Archive unused categories' }));
    const dialog = screen.getByRole('dialog', { name: 'Archive unused categories?' });
    expect(within(dialog).getByText(/Credit cards, Pets/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Archive 2 categories' }));
    expect(categoryActions.archiveUnusedCategories).toHaveBeenCalled();
  });

  it('hides the archive button when every category is used by a bill', () => {
    useCategoriesStore.setState({ byId: { car: category('car', 'Car') } });
    render(<CategoriesPage />);
    expect(
      screen.queryByRole('button', { name: 'Archive unused categories' }),
    ).not.toBeInTheDocument();
  });
});
