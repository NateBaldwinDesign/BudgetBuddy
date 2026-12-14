import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SavingsGoalSchema, type Allowance, type Purchase } from '../../data/schemas';
import {
  useAllowancesStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePurchasesStore,
  useSavingsGoalsStore,
} from '../../data/stores/entityStores';
import { AddPurchaseButton } from './AddPurchaseButton';
import { PurchaseSheet } from './PurchaseSheet';

const actions = vi.hoisted(() => ({
  savePurchase: vi.fn(),
  saveSplitPurchase: vi.fn(),
  removePurchase: vi.fn(),
  saveSpendingLimit: vi.fn(),
}));
vi.mock('../../data/stores/spendingActions', () => actions);
const savingsActions = vi.hoisted(() => ({ saveSavingsTransfer: vi.fn() }));
vi.mock('../../data/stores/savingsActions', () => savingsActions);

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
  splitId: null,
};

describe('PurchaseSheet', () => {
  beforeEach(() => {
    actions.savePurchase.mockReset().mockResolvedValue(null);
    actions.saveSplitPurchase.mockReset().mockResolvedValue(null);
    actions.removePurchase.mockReset().mockResolvedValue(undefined);
    savingsActions.saveSavingsTransfer.mockReset().mockResolvedValue(null);
    useSavingsGoalsStore.setState({
      status: 'ready',
      byId: {
        trip: SavingsGoalSchema.parse({ ...meta, id: 'trip', name: 'Trip', balanceCents: 0 }),
      },
    });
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
    const chips = within(screen.getByRole('radiogroup', { name: 'Allowance' })).getAllByRole(
      'radio',
    );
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

  it('starts a new purchase from a draft without choosing an allowance', async () => {
    render(
      <PurchaseSheet
        isOpen
        purchase={null}
        draft={{ amountCents: 6125, date: '2026-12-07', merchant: 'Grocery Mart' }}
        today="2026-12-20"
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByLabelText('Amount')).toHaveValue('61.25');
    expect(screen.getByRole('combobox', { name: 'Where (optional)' })).toHaveValue('Grocery Mart');
    expect(
      within(screen.getByRole('radiogroup', { name: 'Allowance' })).queryByRole('radio', {
        checked: true,
      }),
    ).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Groceries' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(actions.savePurchase).toHaveBeenCalledWith({
      id: undefined,
      amountCents: 6125,
      allowanceId: 'food',
      date: '2026-12-07',
      merchant: 'Grocery Mart',
      note: '',
    });
  });

  it('suggests merchants from earlier purchases', async () => {
    usePurchasesStore.setState({ byId: { p1: { ...purchase, merchant: 'Maverik' } } });
    render(<PurchaseSheet isOpen purchase={null} today="2026-12-20" onClose={vi.fn()} />);
    await userEvent.type(screen.getByRole('combobox', { name: 'Where (optional)' }), 'mav');
    expect(screen.getByRole('option', { name: 'Maverik' })).toBeInTheDocument();
  });

  it('saves a transfer to a savings goal instead of logging a purchase', async () => {
    render(<AddPurchaseButton today="2026-12-20" />);
    await userEvent.click(screen.getByRole('button', { name: 'Purchase' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Transfer to savings' }));
    await userEvent.type(screen.getByLabelText('Amount'), '2500');
    await userEvent.click(screen.getByRole('button', { name: /Savings goal/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Trip' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save transfer' }));
    expect(savingsActions.saveSavingsTransfer).toHaveBeenCalledWith({
      goalId: 'trip',
      amountCents: 2500,
      date: '2026-12-20',
      note: '',
    });
    expect(actions.savePurchase).not.toHaveBeenCalled();
    expect(actions.saveSplitPurchase).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it.each([
    ['Pick a date inside one of your pay periods.', false],
    ['Storage full', true],
  ])('keeps an unsuccessful transfer open: %s', async (message, throws) => {
    if (throws) savingsActions.saveSavingsTransfer.mockRejectedValue(new Error(message));
    else savingsActions.saveSavingsTransfer.mockResolvedValue(message);
    render(<PurchaseSheet isOpen purchase={null} today="2026-12-20" onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Transfer to savings' }));
    await userEvent.type(screen.getByLabelText('Amount'), '2500');
    await userEvent.click(screen.getByRole('button', { name: /Savings goal/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Trip' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save transfer' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save transfer' })).toBeEnabled();
  });

  it('does not offer to convert an existing purchase into a savings transfer', () => {
    render(<PurchaseSheet isOpen purchase={purchase} today="2026-12-20" onClose={vi.fn()} />);
    expect(screen.queryByRole('radio', { name: 'Transfer to savings' })).not.toBeInTheDocument();
  });

  it('prevents another transfer while a save is in progress', async () => {
    let finish = () => {};
    savingsActions.saveSavingsTransfer.mockReturnValue(
      new Promise<null>((resolve) => {
        finish = () => resolve(null);
      }),
    );
    render(<PurchaseSheet isOpen purchase={null} today="2026-12-20" onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Transfer to savings' }));
    await userEvent.type(screen.getByLabelText('Amount'), '2500');
    await userEvent.click(screen.getByRole('button', { name: /Savings goal/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Trip' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save transfer' }));
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.getByLabelText('Amount')).toBeDisabled();
    expect(screen.getByRole('radio', { name: 'Purchase' })).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Saving…' }));
    expect(savingsActions.saveSavingsTransfer).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });

  it('reviews a bank amount on the existing purchase without changing its other details', async () => {
    render(
      <PurchaseSheet
        isOpen
        purchase={purchase}
        bankAmountCents={936}
        today="2026-12-20"
        onClose={vi.fn()}
      />,
    );
    expect(screen.getByLabelText('Amount')).toHaveValue('9.36');
    expect(screen.getByText(/Previously entered: \$9\.00/)).toBeInTheDocument();
    expect(actions.savePurchase).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(actions.savePurchase).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'p1',
        amountCents: 936,
        allowanceId: 'gas',
        date: purchase.date,
        note: 'Fill up',
      }),
    );
  });

  it('does not save a proposed bank amount when the review is cancelled', async () => {
    const onClose = vi.fn();
    render(
      <PurchaseSheet
        isOpen
        purchase={purchase}
        bankAmountCents={936}
        today="2026-12-20"
        onClose={onClose}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onClose).toHaveBeenCalled();
    expect(actions.savePurchase).not.toHaveBeenCalled();
    expect(actions.saveSplitPurchase).not.toHaveBeenCalled();
  });

  it('offers an open mini budget and logs a purchase to one of its lines', async () => {
    const xmas: Allowance = {
      ...allowance('xmas', 'Christmas'),
      kind: 'miniBudget',
      startDate: '2026-11-15',
      endDate: '2026-12-24',
    };
    useAllowancesStore.setState({ byId: { gas: allowance('gas', 'Gas'), xmas } });
    useMiniBudgetGroupsStore.setState({
      byId: {
        kids: { ...meta, id: 'kids', allowanceId: 'xmas', name: 'Kids', sortOrder: 0 },
      },
    });
    const line = (id: string, name: string, sortOrder: number) => ({
      ...meta,
      id,
      allowanceId: 'xmas',
      groupId: 'kids',
      name,
      plannedCents: 2000,
      sortOrder,
    });
    useMiniBudgetLinesStore.setState({
      byId: { b: line('b', 'Ava → Dad', 1), a: line('a', 'Ava → Mom', 0) },
    });
    render(<PurchaseSheet isOpen purchase={null} today="2026-12-20" onClose={vi.fn()} />);
    await userEvent.type(screen.getByLabelText('Amount'), '15');
    await userEvent.click(screen.getByRole('radio', { name: 'Christmas' }));
    await userEvent.click(screen.getByRole('button', { name: /What’s it for\?/ }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Kids · Ava → Mom',
      'Kids · Ava → Dad',
      'Not planned yet',
    ]);
    await userEvent.click(screen.getByRole('option', { name: 'Kids · Ava → Dad' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(actions.savePurchase).toHaveBeenCalledWith(
      expect.objectContaining({ allowanceId: 'xmas', miniBudgetLineId: 'b' }),
    );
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

  describe('a split purchase', () => {
    const parts = {
      s1: { ...purchase, id: 's1', amountCents: 6000, allowanceId: 'food', splitId: 'split' },
      s2: { ...purchase, id: 's2', amountCents: 4000, allowanceId: 'gas', splitId: 'split' },
    };

    it('logs a new split purchase as parts', async () => {
      render(<PurchaseSheet isOpen purchase={null} today="2026-12-20" onClose={vi.fn()} />);
      await userEvent.type(screen.getByLabelText('Amount'), '25.00');
      await userEvent.click(screen.getByRole('button', { name: 'Split this purchase' }));
      await userEvent.click(
        within(screen.getByRole('region', { name: 'Part 1' })).getByRole('button', {
          name: /Line item/,
        }),
      );
      await userEvent.click(screen.getByRole('option', { name: 'Groceries' }));
      await userEvent.type(
        within(screen.getByRole('region', { name: 'Part 1' })).getByLabelText('Amount'),
        '20.00',
      );
      await userEvent.click(
        within(screen.getByRole('region', { name: 'Part 2' })).getByRole('button', {
          name: /Line item/,
        }),
      );
      await userEvent.click(screen.getByRole('option', { name: 'Gas' }));
      await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
      expect(actions.saveSplitPurchase).toHaveBeenCalledWith({
        ids: [],
        date: '2026-12-20',
        merchant: '',
        note: '',
        parts: [
          { amountCents: 2000, allowanceId: 'food' },
          { amountCents: 500, allowanceId: 'gas' },
        ],
      });
    });

    it('opens all of its parts, saves them together, and deletes them together', async () => {
      usePurchasesStore.setState({ byId: parts });
      const onClose = vi.fn();
      render(<PurchaseSheet isOpen purchase={parts.s1} today="2026-12-20" onClose={onClose} />);
      expect(screen.getAllByLabelText('Amount')[0]).toHaveValue('100.00');
      expect(
        within(screen.getByRole('region', { name: 'Part 1' })).getByLabelText('Amount'),
      ).toHaveValue('60.00');
      expect(
        within(screen.getByRole('region', { name: 'Part 2' })).getByText('$40.00'),
      ).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
      expect(actions.saveSplitPurchase).toHaveBeenCalledWith(
        expect.objectContaining({
          ids: ['s1', 's2'],
          parts: [
            { amountCents: 6000, allowanceId: 'food' },
            { amountCents: 4000, allowanceId: 'gas' },
          ],
        }),
      );
      await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
      expect(actions.removePurchase).toHaveBeenCalledWith('s1');
      expect(actions.removePurchase).toHaveBeenCalledWith('s2');
    });

    it('reviews a bank total while preserving the split and its existing IDs', async () => {
      usePurchasesStore.setState({ byId: parts });
      render(
        <PurchaseSheet
          isOpen
          purchase={parts.s1}
          bankAmountCents={10036}
          today="2026-12-20"
          onClose={vi.fn()}
        />,
      );
      expect(screen.getAllByLabelText('Amount')[0]).toHaveValue('100.36');
      expect(screen.getByText(/Previously entered: \$100\.00/)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
      expect(actions.saveSplitPurchase).toHaveBeenCalledWith(
        expect.objectContaining({
          ids: ['s1', 's2'],
          parts: [
            { amountCents: 6000, allowanceId: 'food' },
            { amountCents: 4036, allowanceId: 'gas' },
          ],
        }),
      );
      expect(actions.savePurchase).not.toHaveBeenCalled();
    });
  });
});
