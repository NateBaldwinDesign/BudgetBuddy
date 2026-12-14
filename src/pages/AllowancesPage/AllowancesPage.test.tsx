import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import type { Allowance } from '../../data/schemas';
import {
  useAllowancesStore,
  useCategoriesStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { AllowancesPage } from './AllowancesPage';

const actions = vi.hoisted(() => ({ saveDefaultLimit: vi.fn() }));
vi.mock('../../data/stores/spendingActions', () => actions);
const miniBudgetActions = vi.hoisted(() => ({
  createMiniBudget: vi.fn(() => Promise.resolve('xmas')),
}));
vi.mock('../../data/stores/miniBudgetActions', () => miniBudgetActions);
vi.mock('../../functions/plainDate', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../functions/plainDate')>()),
  todayPlainDate: () => '2026-12-20',
}));

const meta = {
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
};
const allowance = (id: string, name: string, extra: Partial<Allowance> = {}): Allowance => ({
  ...meta,
  id,
  name,
  categoryId: null,
  flexible: false,
  frequency: 'paycheck',
  monthPaycheck: 'split',
  kind: 'regular',
  startDate: null,
  endDate: null,
  otherMoneyCents: 0,
  splitMode: 'dollars',
  archived: false,
  ...extra,
});

describe('AllowancesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useCategoriesStore.setState({
      byId: { car: { ...meta, id: 'car', name: 'Car', archived: false } },
      status: 'ready',
    });
    useAllowancesStore.setState({
      byId: { a1: allowance('a1', 'Gas', { categoryId: 'car' }) },
      status: 'ready',
    });
    useSpendingLimitsStore.setState({
      byId: {
        limit_a1_all: {
          ...meta,
          id: 'limit_a1_all',
          allowanceId: 'a1',
          periodId: null,
          amountCents: 12000,
        },
        limit_a1_p1: {
          ...meta,
          id: 'limit_a1_p1',
          allowanceId: 'a1',
          periodId: 'p1',
          amountCents: 9000,
        },
      },
    });
  });

  it('lists each allowance with its usual amount, without a category', () => {
    render(<AllowancesPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Allowances' })).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Allowances' });
    expect(within(list).getByRole('button', { name: /Gas/ })).not.toHaveTextContent('Car');
    expect(within(list).getByText('$120.00')).toBeInTheDocument();
  });

  it('changes a usual amount for this paycheck and future ones, without resaving the rest', async () => {
    const save = vi.fn();
    useAllowancesStore.setState({ save });
    const user = userEvent.setup();
    render(<AllowancesPage />);
    await user.click(screen.getByRole('button', { name: /Gas/ }));
    const field = screen.getByRole('textbox', { name: 'Usual amount each paycheck' });
    await user.clear(field);
    await user.type(field, '15000');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.saveDefaultLimit).toHaveBeenCalledWith('a1', 15000, '2026-12-20');
    expect(save).not.toHaveBeenCalled();
  });

  it('saves a new name or flexible setting on the allowance', async () => {
    const save = vi.fn();
    useAllowancesStore.setState({ save });
    const user = userEvent.setup();
    render(<AllowancesPage />);
    await user.click(screen.getByRole('button', { name: /Gas/ }));
    await user.click(screen.getByRole('switch', { name: 'Flexible' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'a1', name: 'Gas', categoryId: 'car', flexible: true }),
    );
    expect(actions.saveDefaultLimit).not.toHaveBeenCalled();
  });

  it('adds an allowance with a usual amount', async () => {
    const save = vi.fn(() => Promise.resolve(allowance('a2', 'Pets')));
    useAllowancesStore.setState({ save });
    const user = userEvent.setup();
    render(<AllowancesPage />);
    await user.click(screen.getByRole('button', { name: 'Add an allowance' }));
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Pets');
    await user.type(screen.getByRole('textbox', { name: 'Usual amount each paycheck' }), '5000');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Pets', flexible: false }));
    const savedId = (save.mock.calls[0] as unknown as [{ id: string }])[0].id;
    await vi.waitFor(() =>
      expect(actions.saveDefaultLimit).toHaveBeenCalledWith(savedId, 5000, '2026-12-20'),
    );
  });

  it('adds a mini budget and opens its page', async () => {
    const save = vi.fn();
    useAllowancesStore.setState({ save });
    const location = memoryLocation({ path: '/allowances', record: true });
    const user = userEvent.setup();
    render(
      <Router hook={location.hook}>
        <AllowancesPage />
      </Router>,
    );
    await user.click(screen.getByRole('button', { name: 'Add an allowance' }));
    await user.click(screen.getByRole('radio', { name: /Mini budget/ }));
    await user.type(screen.getByRole('textbox', { name: 'Name' }), 'Christmas');
    fireEvent.change(screen.getByLabelText('Start date'), { target: { value: '2026-12-01' } });
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(miniBudgetActions.createMiniBudget).toHaveBeenCalledWith({
      name: 'Christmas',
      startDate: '2026-12-01',
      endDate: null,
    });
    await vi.waitFor(() => expect(location.history).toContain('/allowances/xmas'));
    expect(save).not.toHaveBeenCalled();
    expect(actions.saveDefaultLimit).not.toHaveBeenCalled();
  });

  it('opens a mini budget’s page when its row is tapped', async () => {
    useAllowancesStore.setState({
      byId: { xmas: allowance('xmas', 'Christmas', { kind: 'miniBudget' }) },
    });
    const location = memoryLocation({ path: '/allowances', record: true });
    render(
      <Router hook={location.hook}>
        <AllowancesPage />
      </Router>,
    );
    await userEvent.click(screen.getByRole('button', { name: /Christmas/ }));
    expect(location.history).toContain('/allowances/xmas');
  });

  describe('search and filters', () => {
    beforeEach(() => {
      useAllowancesStore.setState({
        byId: {
          a1: allowance('a1', 'Gas', { categoryId: 'car' }),
          a2: allowance('a2', 'Fun money', { flexible: true }),
          a3: allowance('a3', 'Groceries'),
        },
        status: 'ready',
      });
    });

    const listed = () =>
      within(screen.getByRole('list', { name: 'Allowances' }))
        .getAllByRole('button')
        .map((row) => row.textContent);

    it('narrows the list as you type, by name, and says how many match', async () => {
      const user = userEvent.setup();
      render(<AllowancesPage />);
      const search = screen.getByRole('searchbox', { name: 'Search allowances' });
      await user.type(search, 'gro');
      expect(listed()).toEqual([expect.stringContaining('Groceries')]);
      expect(screen.getByText('Showing 1 of 3')).toBeInTheDocument();
      await user.clear(search);
      await user.type(search, 'car');
      expect(screen.getByText('No allowances match')).toBeInTheDocument();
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
      await user.type(screen.getByRole('searchbox', { name: 'Search allowances' }), 'zebra');
      expect(screen.getByText('No allowances match')).toBeInTheDocument();
      await user.click(screen.getByRole('button', { name: 'Clear filters' }));
      expect(listed()).toHaveLength(3);
    });
  });
});
