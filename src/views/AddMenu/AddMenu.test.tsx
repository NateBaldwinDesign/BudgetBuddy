import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import type { Allowance, PayPeriod } from '../../data/schemas';
import {
  useAllowancesStore,
  useCategoriesStore,
  useMiniBudgetFundingStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePayPeriodsStore,
  usePurchasesStore,
} from '../../data/stores/entityStores';
import { AddMenu } from './AddMenu';

const spending = vi.hoisted(() => ({
  savePurchase: vi.fn(),
  saveSplitPurchase: vi.fn(),
  removePurchase: vi.fn(),
  saveSpendingLimit: vi.fn(),
  applyAllowanceTrims: vi.fn(),
}));
vi.mock('../../data/stores/spendingActions', () => spending);
const bills = vi.hoisted(() => ({ saveBill: vi.fn() }));
vi.mock('../../data/stores/billActions', () => bills);
vi.mock('../../functions/createId', () => ({ createId: () => 'new-bill' }));

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const period = (id: string, startDate: string, endDate: string): PayPeriod => ({
  ...meta,
  id,
  startDate,
  endDate,
  leftoverChoice: null,
  leftoverAmountCents: null,
  carryoverCents: null,
  balanceCorrectionCents: null,
  status: 'open',
});
const christmas: Allowance = {
  ...meta,
  id: 'xmas',
  name: 'Christmas',
  categoryId: null,
  flexible: false,
  frequency: 'paycheck',
  monthPaycheck: 'split',
  kind: 'miniBudget',
  startDate: '2026-12-01',
  endDate: '2026-12-24',
  otherMoneyCents: 0,
  splitMode: 'dollars',
  archived: false,
};

const renderMenu = (periodId = 'p-dec-18') => {
  const onAddMoneyIn = vi.fn();
  const location = memoryLocation({ path: '/paycheck', record: true });
  render(
    <Router hook={location.hook}>
      <AddMenu periodId={periodId} today="2026-12-20" onAddMoneyIn={onAddMoneyIn} />
    </Router>,
  );
  return { onAddMoneyIn, location };
};
const openMenu = async () => {
  await userEvent.click(screen.getByRole('button', { name: 'Add' }));
  return screen.getByRole('menu', { name: 'Add' });
};

describe('AddMenu', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    usePayPeriodsStore.setState({
      byId: {
        'p-dec-4': period('p-dec-4', '2026-12-04', '2026-12-17'),
        'p-dec-18': period('p-dec-18', '2026-12-18', '2026-12-31'),
      },
    });
    useAllowancesStore.setState({ byId: {} });
    useCategoriesStore.setState({
      status: 'ready',
      byId: { home: { ...meta, id: 'home', name: 'Home', archived: false } },
    } as never);
    usePurchasesStore.setState({ byId: {} });
    useMiniBudgetFundingStore.setState({ byId: {} });
    useMiniBudgetGroupsStore.setState({ byId: {} });
    useMiniBudgetLinesStore.setState({ byId: {} });
  });

  it('lists every kind of thing you can add', async () => {
    renderMenu();
    const menu = await openMenu();
    expect(
      within(menu)
        .getAllByRole('menuitem')
        .map((item) => item.textContent),
    ).toEqual(['Purchase', 'Transfer to savings', 'One-time bill', 'Money in']);
  });

  it('opens the purchase sheet for a purchase', async () => {
    renderMenu();
    await userEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Purchase' }));
    const sheet = screen.getByRole('dialog', { name: 'Log a purchase' });
    expect(within(sheet).getByRole('radio', { name: 'Purchase' })).toBeChecked();
  });

  it('opens the same sheet set to a savings transfer', async () => {
    renderMenu();
    await userEvent.click(
      within(await openMenu()).getByRole('menuitem', { name: 'Transfer to savings' }),
    );
    const sheet = screen.getByRole('dialog', { name: 'Log a purchase' });
    expect(within(sheet).getByRole('radio', { name: 'Transfer to savings' })).toBeChecked();
  });

  it('adds a one-time bill due today in this paycheck', async () => {
    renderMenu();
    await userEvent.click(
      within(await openMenu()).getByRole('menuitem', { name: 'One-time bill' }),
    );
    const sheet = screen.getByRole('dialog', { name: 'Add one-time bill' });
    expect(within(sheet).getByLabelText('Due date')).toHaveValue('2026-12-20');
    await userEvent.type(within(sheet).getByLabelText('Name'), 'Plumber');
    await userEvent.type(within(sheet).getByLabelText('Amount'), '25000');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Add bill' }));
    expect(bills.saveBill).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'new-bill', name: 'Plumber', amountCents: 25000 }),
    );
  });

  it('leaves out one-time bills on a paycheck that has ended', async () => {
    renderMenu('p-dec-4');
    const menu = await openMenu();
    expect(within(menu).queryByRole('menuitem', { name: 'One-time bill' })).not.toBeInTheDocument();
  });

  it('asks the page to add money in', async () => {
    const { onAddMoneyIn } = renderMenu();
    await userEvent.click(within(await openMenu()).getByRole('menuitem', { name: 'Money in' }));
    expect(onAddMoneyIn).toHaveBeenCalledOnce();
  });

  it('offers to add money to a mini budget open this paycheck', async () => {
    useAllowancesStore.setState({ byId: { xmas: christmas } });
    const { location } = renderMenu();
    await userEvent.click(
      within(await openMenu()).getByRole('menuitem', { name: 'Add money to Christmas' }),
    );
    expect(location.history.at(-1)).toBe('/allowances/xmas');
  });
});
