import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Allowance, Category } from '../../data/schemas';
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
  archived: false,
  ...extra,
});
const category = (id: string, name: string, archived = false): Category => ({
  ...meta,
  id,
  name,
  archived,
});

function setup(overrides: Partial<AllowanceManagerProps> = {}) {
  const props: AllowanceManagerProps = {
    allowances: [
      allowance('gas', 'Gas', { categoryId: 'car' }),
      allowance('fun', 'Fun money', { flexible: true }),
      allowance('old', 'Old stuff', { archived: true }),
    ],
    categories: [
      category('car', 'Car'),
      category('cards', 'Credit cards'),
      category('x', 'Gone', true),
    ],
    usedAllowanceIds: new Set(['gas']),
    usualAmounts: new Map([['gas', 12000]]),
    onAdd: vi.fn(),
    onSave: vi.fn(),
    onSetArchived: vi.fn(),
    onRemove: vi.fn(),
    ...overrides,
  };
  render(<AllowanceManager {...props} />);
  return props;
}

const openSelect = async (dialog: HTMLElement) =>
  userEvent.click(within(dialog).getByRole('button', { name: /Category/ }));

describe('AllowanceManager', () => {
  it('shows each allowance’s category, flexible, use, and usual amount', () => {
    setup();
    const list = screen.getByRole('list', { name: 'Allowances' });
    expect(within(list).getByRole('button', { name: /Gas/ })).toHaveTextContent(
      'GasCar · In use$120.00',
    );
    expect(within(list).getByRole('button', { name: /Fun money/ })).toHaveTextContent(
      'Fun moneyFlexibleNot set',
    );
    expect(screen.getByRole('list', { name: 'Archived allowances' })).toHaveTextContent(
      'Old stuff',
    );
  });

  it('adds an allowance with a category, usual amount, and flexible', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Add an allowance' }));
    const dialog = screen.getByRole('dialog', { name: 'Add an allowance' });
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Card paydown');
    await openSelect(dialog);
    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual(['No category', 'Car', 'Credit cards']);
    await userEvent.click(screen.getByRole('option', { name: 'Credit cards' }));
    await userEvent.type(
      within(dialog).getByRole('textbox', { name: 'Usual amount each paycheck' }),
      '5000',
    );
    await userEvent.click(within(dialog).getByRole('switch', { name: 'Flexible' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(props.onAdd).toHaveBeenCalledWith({
      name: 'Card paydown',
      categoryId: 'cards',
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
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(props.onAdd).toHaveBeenCalledWith({
      name: 'Groceries',
      categoryId: null,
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

  it('adds an allowance with no category and refuses duplicate names', async () => {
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
      categoryId: null,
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
    await openSelect(dialog);
    await userEvent.click(screen.getByRole('option', { name: 'No category' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(props.onSave).toHaveBeenCalledWith(expect.objectContaining({ id: 'gas' }), {
      name: 'Gas',
      categoryId: null,
      flexible: false,
      frequency: 'paycheck',
      monthPaycheck: 'split',
      usualAmountCents: 12000,
    });
  });

  it('keeps an archived category the allowance already has as a choice', async () => {
    setup({ allowances: [allowance('a', 'Arcade', { categoryId: 'x' })] });
    await userEvent.click(screen.getByRole('button', { name: /Arcade/ }));
    await openSelect(screen.getByRole('dialog', { name: 'Edit allowance' }));
    expect(screen.getByRole('option', { name: 'Gone' })).toBeInTheDocument();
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
});
