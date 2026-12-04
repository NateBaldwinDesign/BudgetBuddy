import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Category, Purchase } from '../../data/schemas';
import { useCategoriesStore, usePurchasesStore } from '../../data/stores/entityStores';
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
const category = (id: string, name: string): Category => ({
  ...meta,
  id,
  name,
  archived: false,
  flexible: false,
});
const purchase: Purchase = {
  ...meta,
  id: 'p1',
  date: '2026-12-19',
  amountCents: 900,
  categoryId: 'gas',
  periodId: 'pay-2026-12-18',
  note: 'Fill up',
  enteredBy: 'nate@example.com',
};

describe('PurchaseSheet', () => {
  beforeEach(() => {
    actions.savePurchase.mockReset().mockResolvedValue(null);
    actions.removePurchase.mockReset().mockResolvedValue(undefined);
    useCategoriesStore.setState({
      byId: { food: category('food', 'Groceries'), gas: category('gas', 'Gas') },
    });
    usePurchasesStore.setState({ byId: { p1: purchase } });
  });

  it('opens from the floating button and logs a purchase', async () => {
    render(<AddPurchaseButton today="2026-12-20" />);
    await userEvent.click(screen.getByRole('button', { name: 'Purchase' }));
    expect(screen.getByRole('dialog', { name: 'Log a purchase' })).toBeInTheDocument();
    // Gas has been used before, so it comes first.
    const chips = screen.getAllByRole('radio');
    expect(chips.map((chip) => chip.textContent)).toEqual(['Gas', 'Groceries']);
    await userEvent.type(screen.getByLabelText('Amount'), '12');
    await userEvent.click(screen.getByRole('radio', { name: 'Groceries' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(actions.savePurchase).toHaveBeenCalledWith({
      id: undefined,
      amountCents: 1200,
      categoryId: 'food',
      date: '2026-12-20',
      note: '',
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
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
