import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Allowance, Purchase } from '../../data/schemas';
import { useAllowancesStore, usePurchasesStore } from '../../data/stores/entityStores';
import { AddPurchaseButton } from './AddPurchaseButton';
import { PurchaseSheet } from './PurchaseSheet';

const actions = vi.hoisted(() => ({
  savePurchase: vi.fn(),
  removePurchase: vi.fn(),
  saveSpendingLimit: vi.fn(),
}));
vi.mock('../../data/stores/spendingActions', () => actions);

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const allowance = (id: string, name: string): Allowance => ({
  ...meta,
  id,
  name,
  archived: false,
  categoryId: null,
  flexible: false,
  frequency: 'paycheck',
  monthPaycheck: 'split',
  kind: 'regular',
  startDate: null,
  endDate: null,
  otherMoneyCents: 0,
  splitMode: 'dollars',
});
const purchase: Purchase = {
  ...meta,
  id: 'p1',
  date: '2026-12-19',
  amountCents: 900,
  allowanceId: 'gas',
  periodId: 'pay-2026-12-18',
  note: 'Fill up',
  enteredBy: 'nate@example.com',
  miniBudgetLineId: null,
  merchant: '',
};

describe('PurchaseSheet', () => {
  beforeEach(() => {
    actions.savePurchase.mockReset().mockResolvedValue(null);
    actions.removePurchase.mockReset().mockResolvedValue(undefined);
    useAllowancesStore.setState({
      byId: { food: allowance('food', 'Groceries'), gas: allowance('gas', 'Gas') },
    });
    usePurchasesStore.setState({ byId: { p1: purchase } });
  });

  it('opens from the floating button and logs a purchase', async () => {
    render(<AddPurchaseButton today="2026-12-20" />);
    await userEvent.click(screen.getByRole('button', { name: 'Purchase' }));
    expect(screen.getByRole('dialog', { name: 'Log a purchase' })).toBeInTheDocument();
    // Gas has been used before, so it comes first; "Unassigned" is always last.
    const chips = screen.getAllByRole('radio');
    expect(chips.map((chip) => chip.textContent)).toEqual(['Gas', 'Groceries', 'Unassigned']);
    await userEvent.type(screen.getByLabelText('Amount'), '1200');
    await userEvent.click(screen.getByRole('radio', { name: 'Groceries' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(actions.savePurchase).toHaveBeenCalledWith({
      id: undefined,
      amountCents: 1200,
      allowanceId: 'food',
      date: '2026-12-20',
      merchant: '',
      note: '',
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('suggests merchants from earlier purchases', async () => {
    usePurchasesStore.setState({ byId: { p1: { ...purchase, merchant: 'Maverik' } } });
    render(<PurchaseSheet isOpen purchase={null} today="2026-12-20" onClose={vi.fn()} />);
    await userEvent.type(screen.getByRole('combobox', { name: 'Where (optional)' }), 'mav');
    expect(screen.getByRole('option', { name: 'Maverik' })).toBeInTheDocument();
  });

  it('leaves mini budgets out of the allowance choices', async () => {
    useAllowancesStore.setState({
      byId: {
        gas: allowance('gas', 'Gas'),
        xmas: { ...allowance('xmas', 'Christmas'), kind: 'miniBudget' },
      },
    });
    render(<PurchaseSheet isOpen purchase={null} today="2026-12-20" onClose={vi.fn()} />);
    expect(screen.queryByRole('radio', { name: 'Christmas' })).not.toBeInTheDocument();
  });

  it('keeps the sheet open and shows a problem from saving', async () => {
    actions.savePurchase.mockResolvedValue('Pick a date inside one of your pay periods.');
    render(<PurchaseSheet isOpen purchase={purchase} today="2026-12-20" onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Pick a date inside');
  });

  it('edits and deletes an existing purchase', async () => {
    const onClose = vi.fn();
    render(<PurchaseSheet isOpen purchase={purchase} today="2026-12-20" onClose={onClose} />);
    expect(screen.getByRole('dialog', { name: 'Edit purchase' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(actions.removePurchase).toHaveBeenCalledWith('p1');
    expect(onClose).toHaveBeenCalled();
  });
});
