import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCategoriesStore, useSpendingLimitsStore } from '../../data/stores/entityStores';
import { AllowancesPage } from './AllowancesPage';

const actions = vi.hoisted(() => ({ saveDefaultLimit: vi.fn() }));
vi.mock('../../data/stores/spendingActions', () => actions);
vi.mock('../../functions/plainDate', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../functions/plainDate')>()),
  todayPlainDate: () => '2026-12-20',
}));

const meta = {
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
};
const category = (id: string, name: string) => ({
  ...meta,
  id,
  name,
  archived: false,
  flexible: false,
});

describe('AllowancesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useCategoriesStore.setState({ byId: { c1: category('c1', 'Gas') }, status: 'ready' });
    useSpendingLimitsStore.setState({
      byId: {
        limit_c1_all: {
          ...meta,
          id: 'limit_c1_all',
          categoryId: 'c1',
          periodId: null,
          amountCents: 12000,
        },
        limit_c1_p1: {
          ...meta,
          id: 'limit_c1_p1',
          categoryId: 'c1',
          periodId: 'p1',
          amountCents: 9000,
        },
      },
    });
  });

  it('lists each category with its usual amount', () => {
    render(<AllowancesPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Allowances' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Categories' });
    expect(within(list).getByText('Gas')).toBeInTheDocument();
    expect(within(list).getByText('$120.00')).toBeInTheDocument();
  });

  it('changes a usual amount for this paycheck and future ones', async () => {
    const user = userEvent.setup();
    render(<AllowancesPage />);
    await user.click(screen.getByRole('button', { name: /Gas/ }));
    const field = screen.getByRole('textbox', { name: 'Usual amount each paycheck' });
    await user.clear(field);
    await user.type(field, '150');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.saveDefaultLimit).toHaveBeenCalledWith('c1', 15000, '2026-12-20');
  });

  it('adds a category with a usual amount', async () => {
    const save = vi.fn(() => Promise.resolve(category('c2', 'Pets')));
    useCategoriesStore.setState({ save });
    const user = userEvent.setup();
    render(<AllowancesPage />);
    await user.click(screen.getByRole('button', { name: 'Add a category' }));
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Pets');
    await user.type(screen.getByRole('textbox', { name: 'Usual amount each paycheck' }), '50');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Pets' }));
    const savedId = (save.mock.calls[0] as unknown as [{ id: string }])[0].id;
    await vi.waitFor(() =>
      expect(actions.saveDefaultLimit).toHaveBeenCalledWith(savedId, 5000, '2026-12-20'),
    );
  });

  it('marks a category flexible', async () => {
    const save = vi.fn(() => Promise.resolve(category('c1', 'Gas')));
    useCategoriesStore.setState({ save });
    const user = userEvent.setup();
    render(<AllowancesPage />);
    await user.click(screen.getByRole('button', { name: /Gas/ }));
    await user.click(screen.getByRole('switch', { name: 'Flexible' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1', flexible: true }));
  });

  describe('search and filters', () => {
    beforeEach(() => {
      useCategoriesStore.setState({
        byId: {
          c1: category('c1', 'Gas'),
          c2: { ...category('c2', 'Fun money'), flexible: true },
          c3: category('c3', 'Groceries'),
        },
        status: 'ready',
      });
    });

    const listed = () =>
      within(screen.getByRole('list', { name: 'Categories' }))
        .getAllByRole('button')
        .map((row) => row.textContent);

    it('narrows the list as you type and says how many match', async () => {
      const user = userEvent.setup();
      render(<AllowancesPage />);
      await user.type(screen.getByRole('searchbox', { name: 'Search categories' }), 'gro');
      expect(listed()).toEqual([expect.stringContaining('Groceries')]);
      expect(screen.getByText('Showing 1 of 3')).toBeInTheDocument();
    });

    it('filters by usual amount and by flexible', async () => {
      const user = userEvent.setup();
      render(<AllowancesPage />);
      await user.click(screen.getByRole('radio', { name: 'Not set' }));
      expect(listed()).toHaveLength(2);
      await user.click(screen.getByRole('radio', { name: 'Flexible' }));
      expect(listed()).toEqual([expect.stringContaining('Fun money')]);
    });

    it('offers to clear when nothing matches', async () => {
      const user = userEvent.setup();
      render(<AllowancesPage />);
      await user.type(screen.getByRole('searchbox', { name: 'Search categories' }), 'zebra');
      expect(screen.getByText('No categories match')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Clear filters' }));
      expect(listed()).toHaveLength(3);
      expect(screen.getByRole('searchbox', { name: 'Search categories' })).toHaveValue('');
    });
  });
});
