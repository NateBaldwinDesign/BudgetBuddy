import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Allowance } from '../../data/schemas';
import { AllowanceManager, type AllowanceManagerProps } from './AllowanceManager';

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
function setup(overrides: Partial<AllowanceManagerProps> = {}) {
  const props: AllowanceManagerProps = {
    allowances: [
      allowance('gas', 'Gas', { categoryId: 'car' }),
      allowance('fun', 'Fun money', { flexible: true }),
      allowance('old', 'Old stuff', { archived: true }),
    ],
    usedAllowanceIds: new Set(['gas']),
    usualAmounts: new Map([['gas', 12000]]),
    onAdd: vi.fn(),
    onSave: vi.fn(),
    onSetArchived: vi.fn(),
    onRemove: vi.fn(),
    onAddMiniBudget: vi.fn(),
    onOpen: vi.fn(),
    ...overrides,
  };
  render(<AllowanceManager {...props} />);
  return props;
}

describe('AllowanceManager', () => {
  it('shows each allowance’s flexible, use, and usual amount', () => {
    setup();
    const list = screen.getByRole('list', { name: 'Allowances' });
    expect(within(list).getByRole('button', { name: /Gas/ })).toHaveTextContent('GasIn use$120.00');
    expect(within(list).getByRole('button', { name: /Fun money/ })).toHaveTextContent(
      'Fun moneyFlexibleNot set',
    );
    expect(screen.getByRole('list', { name: 'Archived allowances' })).toHaveTextContent(
      'Old stuff',
    );
  });

  it('adds an allowance with a usual amount and flexible, without a category', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Add an allowance' }));
    const dialog = screen.getByRole('dialog', { name: 'Add an allowance' });
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Card paydown');
    expect(within(dialog).queryByRole('button', { name: /Category/ })).not.toBeInTheDocument();
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'Usual amount each paycheck' }),
      '5000',
    );
    await userEvent.click(within(dialog).getByRole('switch', { name: 'Flexible' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(props.onAdd).toHaveBeenCalledWith({
      name: 'Card paydown',
      flexible: true,
      frequency: 'paycheck',
      monthPaycheck: 'first',
      usualAmountCents: 5000,
    });
  });

  it('adds a monthly allowance, asking for the usual amount each month', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Add an allowance' }));
    const dialog = screen.getByRole('dialog', { name: 'Add an allowance' });
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Groceries');
    await userEvent.click(within(dialog).getByRole('radio', { name: 'Each month' }));
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'Usual amount each month' }),
      '60000',
    );
    await userEvent.click(within(dialog).getByRole('radio', { name: '2nd paycheck' }));
    expect(
      within(dialog).getByText(/Spending counts against it until next month’s second paycheck/),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(props.onAdd).toHaveBeenCalledWith({
      name: 'Groceries',
      flexible: false,
      frequency: 'month',
      monthPaycheck: 'second',
      usualAmountCents: 60000,
    });
  });

  it('shows a monthly allowance’s usual amount as per month', () => {
    setup({
      allowances: [allowance('food', 'Groceries', { frequency: 'month', monthPaycheck: 'first' })],
      usualAmounts: new Map([['food', 60000]]),
    });
    expect(screen.getByRole('button', { name: /Groceries/ })).toHaveTextContent(
      'GroceriesMonthly, 1st paycheck$600.00 a month',
    );
  });

  it('refuses duplicate names', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Add an allowance' }));
    const dialog = screen.getByRole('dialog', { name: 'Add an allowance' });
    const name = within(dialog).getByRole('textbox', { name: 'Name' });
    await userEvent.type(name, 'gas');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(
      within(dialog).getByText('There’s already an allowance called “gas”'),
    ).toBeInTheDocument();
    await userEvent.clear(name);
    await userEvent.type(name, 'Coffee');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(props.onAdd).toHaveBeenCalledWith({
      name: 'Coffee',
      flexible: false,
      frequency: 'paycheck',
      monthPaycheck: 'first',
      usualAmountCents: null,
    });
  });

  it('edits an allowance, starting from what it has now', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('button', { name: /Gas/ }));
    const dialog = screen.getByRole('dialog', { name: 'Edit allowance' });
    expect(within(dialog).getByRole('textbox', { name: 'Usual amount each paycheck' })).toHaveValue(
      '120.00',
    );
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(props.onSave).toHaveBeenCalledWith(expect.objectContaining({ id: 'gas' }), {
      name: 'Gas',
      flexible: false,
      frequency: 'paycheck',
      monthPaycheck: 'split',
      usualAmountCents: 12000,
    });
  });

  it('archives an allowance in use, and removes an unused one', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('button', { name: /Gas/ }));
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Archive' }));
    expect(props.onSetArchived).toHaveBeenCalledWith(expect.objectContaining({ id: 'gas' }), true);

    await userEvent.click(screen.getByRole('button', { name: /Fun money/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(props.onRemove).toHaveBeenCalledWith(expect.objectContaining({ id: 'fun' }));
  });

  it('lists only the visible allowances, or the empty state when none are', () => {
    setup({ visibleIds: new Set(), emptyState: <p>Nothing matches</p> });
    expect(screen.getByText('Nothing matches')).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Allowances' })).not.toBeInTheDocument();
  });
  describe('mini budgets', () => {
    const christmas = allowance('xmas', 'Christmas', {
      kind: 'miniBudget',
      startDate: '2026-12-01',
      endDate: '2026-12-24',
    });

    it('adds a mini budget with a name and spending window, without the allowance settings', async () => {
      const props = setup();
      await userEvent.click(screen.getByRole('button', { name: 'Add an allowance' }));
      const dialog = screen.getByRole('dialog', { name: 'Add an allowance' });
      await userEvent.click(within(dialog).getByRole('radio', { name: /Mini budget/ }));
      expect(within(dialog).queryByRole('switch', { name: 'Flexible' })).not.toBeInTheDocument();
      expect(
        within(dialog).queryByRole('radiogroup', { name: 'How often' }),
      ).not.toBeInTheDocument();
      await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Christmas');
      fireEvent.change(within(dialog).getByLabelText('Start date'), {
        target: { value: '2026-12-01' },
      });
      fireEvent.change(within(dialog).getByLabelText(/End date/), {
        target: { value: '2026-12-24' },
      });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
      expect(props.onAddMiniBudget).toHaveBeenCalledWith({
        name: 'Christmas',
        startDate: '2026-12-01',
        endDate: '2026-12-24',
      });
      expect(props.onAdd).not.toHaveBeenCalled();
    });

    it('refuses an end date before the start date', async () => {
      const props = setup();
      await userEvent.click(screen.getByRole('button', { name: 'Add an allowance' }));
      const dialog = screen.getByRole('dialog', { name: 'Add an allowance' });
      await userEvent.click(within(dialog).getByRole('radio', { name: /Mini budget/ }));
      await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Trip');
      fireEvent.change(within(dialog).getByLabelText('Start date'), {
        target: { value: '2026-07-10' },
      });
      fireEvent.change(within(dialog).getByLabelText(/End date/), {
        target: { value: '2026-07-01' },
      });
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
      expect(
        within(dialog).getByText('The end date can’t be before the start date.'),
      ).toBeInTheDocument();
      expect(props.onAddMiniBudget).not.toHaveBeenCalled();
    });

    it('lists a mini budget with its window and opens it when tapped', async () => {
      const props = setup({ allowances: [christmas] });
      const row = screen.getByRole('button', { name: /Christmas/ });
      expect(row).toHaveTextContent('ChristmasMini budgetDec 1 – Dec 24');
      await userEvent.click(row);
      expect(props.onOpen).toHaveBeenCalledWith(christmas);
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
  });
});
