import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Route, Router } from 'wouter';
import { useHashLocation } from 'wouter/use-hash-location';
import { memoryLocation } from 'wouter/memory-location';
import { toastQueue } from '../../components/Toast/toastQueue';
import type { Allowance, MiniBudgetGroup, MiniBudgetLine, Purchase } from '../../data/schemas';
import {
  useAllowancesStore,
  useMiniBudgetFundingStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSavingsGoalsStore,
} from '../../data/stores/entityStores';
import { MiniBudgetPage } from './MiniBudgetPage';

const actions = vi.hoisted(() => ({
  addMiniBudgetGroup: vi.fn(),
  renameMiniBudgetGroup: vi.fn(),
  addMiniBudgetLine: vi.fn(),
  saveMiniBudgetLine: vi.fn(),
  setPlannedAmounts: vi.fn(() => Promise.resolve(new Map([['ava', 10000]]))),
  removeMiniBudgetLine: vi.fn(),
  removeMiniBudgetGroup: vi.fn(),
  setPaycheckFunding: vi.fn(),
  setSavingsFunding: vi.fn(),
  removeMiniBudgetFunding: vi.fn(),
  duplicateMiniBudget: vi.fn(() => Promise.resolve('copy')),
}));
vi.mock('../../data/stores/miniBudgetActions', () => actions);

const meta = {
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
};
const christmas = (extra: Partial<Allowance> = {}): Allowance => ({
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
  otherMoneyCents: 100000,
  spendingTargetCents: 100000,
  splitMode: 'dollars',
  archived: false,
  ...extra,
});
const group = (id: string, name: string, sortOrder: number): MiniBudgetGroup => ({
  ...meta,
  id,
  allowanceId: 'xmas',
  name,
  sortOrder,
});
const line = (
  id: string,
  groupId: string,
  plannedCents: number,
  sortOrder = 0,
): MiniBudgetLine => ({
  ...meta,
  id,
  allowanceId: 'xmas',
  groupId,
  name: id.charAt(0).toUpperCase() + id.slice(1),
  plannedCents,
  sortOrder,
});
const purchase = (id: string, amountCents: number, miniBudgetLineId: string | null): Purchase => ({
  ...meta,
  id,
  allowanceId: 'xmas',
  miniBudgetLineId,
  merchant: '',
  splitId: null,
  amountCents,
  date: '2026-12-05',
  note: '',
  enteredBy: '',
  periodId: 'p1',
});

const save = vi.fn();

function renderPage(path = '/allowances/xmas') {
  const location = memoryLocation({ path, record: true });
  const user = userEvent.setup();
  render(
    <Router hook={location.hook}>
      <MiniBudgetPage params={{ id: 'xmas' }} />
    </Router>,
  );
  return { location, user };
}

describe('MiniBudgetPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAllowancesStore.setState({ status: 'ready', byId: { xmas: christmas() }, save });
    useMiniBudgetGroupsStore.setState({
      byId: { kids: group('kids', 'Kids', 0), parents: group('parents', 'Mom and Dad', 1) },
    });
    useMiniBudgetLinesStore.setState({
      byId: {
        ava: line('ava', 'kids', 10000, 0),
        ben: line('ben', 'kids', 30000, 1),
        mom: line('mom', 'parents', 20000),
      },
    });
    useMiniBudgetFundingStore.setState({ byId: {} });
    usePurchasesStore.setState({ byId: { p1: purchase('p1', 4500, 'ava') } });
    usePayPeriodsStore.setState({
      byId: {
        p1: { ...meta, id: 'p1', startDate: '2026-12-04', endDate: '2026-12-17' },
        p2: { ...meta, id: 'p2', startDate: '2026-12-18', endDate: '2026-12-31' },
        p3: { ...meta, id: 'p3', startDate: '2027-01-01', endDate: '2027-01-14' },
      },
    } as never);
    useSavingsGoalsStore.setState({
      byId: { g1: { ...meta, id: 'g1', name: 'Christmas fund', balanceCents: 50000 } },
    } as never);
  });

  it('says when it is loading, and when it can’t be found', () => {
    useAllowancesStore.setState({ status: 'loading', byId: {} });
    const { unmount } = render(<MiniBudgetPage params={{ id: 'xmas' }} />);
    expect(screen.getByRole('status')).toHaveTextContent('Loading…');
    unmount();
    useAllowancesStore.setState({ status: 'ready' });
    render(<MiniBudgetPage params={{ id: 'xmas' }} />);
    expect(screen.getByRole('heading', { name: 'Mini budget not found' })).toBeInTheDocument();
  });
  it('shows a load error without exposing an incomplete editor', () => {
    useAllowancesStore.setState({ status: 'error', error: 'Saved information could not be read.' });
    renderPage();
    expect(screen.getByRole('alert')).toHaveTextContent('Saved information could not be read.');
    expect(screen.queryByRole('button', { name: 'Add money' })).not.toBeInTheDocument();
  });

  it.each(['Add money', 'Link savings goal'])(
    'opens %s for an unfunded budget without groups or lines',
    async (label) => {
      useAllowancesStore.setState({
        byId: { xmas: christmas({ otherMoneyCents: 0, spendingTargetCents: null }) },
      });
      useMiniBudgetGroupsStore.setState({ byId: {} });
      useMiniBudgetLinesStore.setState({ byId: {} });
      usePurchasesStore.setState({ byId: {} });
      const { user } = renderPage();
      await user.click(screen.getByRole('button', { name: label }));
      const sheet = screen.getByRole('dialog', { name: label });
      if (label === 'Add money') {
        await user.click(within(sheet).getByRole('radio', { name: 'Other money' }));
        await user.type(within(sheet).getByRole('textbox', { name: 'Amount' }), '2500');
      } else {
        await user.click(within(sheet).getByRole('button', { name: /Dedicated savings goal/ }));
        await user.click(screen.getByRole('option', { name: 'Christmas fund ($500.00 saved)' }));
      }
      if (label === 'Add money') {
        expect(within(sheet).getByRole('textbox', { name: 'Amount' })).toHaveValue('25.00');
      } else {
        expect(
          within(sheet).getByRole('button', { name: /Dedicated savings goal/ }),
        ).toHaveTextContent('Christmas fund');
      }
      expect(
        within(sheet).getByRole('button', { name: label === 'Add money' ? 'Save' : label }),
      ).toBeEnabled();
    },
  );

  it('shows the window, money in, planned, spent, and each group', () => {
    renderPage();
    expect(screen.getByRole('heading', { level: 1, name: 'Christmas' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '← Allowances' })).toHaveAttribute(
      'href',
      '/allowances',
    );
    expect(screen.getByText('Dec 1 – Dec 24')).toBeInTheDocument();
    const legend = screen.getByRole('list', { name: 'How the money is planned' });
    expect(legend).toHaveTextContent('Kids$400.0040%');
    expect(legend).toHaveTextContent('Left to plan$400.0040%');
    expect(screen.getByRole('heading', { name: 'Mom and Dad' })).toBeInTheDocument();
    expect(screen.getByText('$45.00')).toBeInTheDocument();
  });

  it('saves the spending target without changing reserves or line amounts', async () => {
    const { user } = renderPage();
    const field = screen.getByRole('textbox', { name: 'Spending target' });
    await user.clear(field);
    await user.type(field, '50000');
    await user.tab();
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ spendingTargetCents: 50000, otherMoneyCents: 100000 }),
    );
    expect(actions.setPlannedAmounts).not.toHaveBeenCalled();
  });
  it('clears the target without clearing or rescaling line plans', async () => {
    const { user } = renderPage();
    await user.clear(screen.getByRole('textbox', { name: 'Spending target' }));
    await user.tab();
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ spendingTargetCents: null }));
    expect(actions.setPlannedAmounts).not.toHaveBeenCalled();
  });

  it('allows percentage planning from a target with no funding', () => {
    useAllowancesStore.setState({ byId: { xmas: christmas({ otherMoneyCents: 0 }) } });
    renderPage();
    expect(screen.getByRole('radio', { name: '%' })).toBeEnabled();
  });
  it('keeps an explicit zero target but disables percentage and full-target rescaling', () => {
    useAllowancesStore.setState({ byId: { xmas: christmas({ spendingTargetCents: 0 }) } });
    renderPage();
    expect(screen.getByRole('textbox', { name: 'Spending target' })).toHaveValue('0.00');
    expect(screen.getByRole('radio', { name: '%' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Use the full target' })).toBeDisabled();
    expect(actions.setPlannedAmounts).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: 'Ava planned' })).toHaveValue('100.00');
  });

  it('shows target saving errors beside the target without claiming it saved', async () => {
    save.mockRejectedValueOnce(new Error('Could not save the target. Try again.'));
    const { user } = renderPage();
    const target = screen.getByRole('textbox', { name: 'Spending target' });
    await user.clear(target);
    await user.type(target, '24000');
    await user.tab();
    expect(await screen.findByText('Could not save the target. Try again.')).toBeInTheDocument();
  });

  it('lists money in from paychecks and savings', () => {
    useMiniBudgetFundingStore.setState({
      byId: {
        f1: {
          ...meta,
          id: 'f1',
          allowanceId: 'xmas',
          source: 'paycheck',
          periodId: 'p1',
          goalId: null,
          amountCents: 20000,
          transferStatus: 'planned',
          transferredCents: 0,
        },
        f2: {
          ...meta,
          id: 'f2',
          allowanceId: 'xmas',
          source: 'savings',
          periodId: null,
          goalId: 'g1',
          amountCents: 30000,
          transferStatus: 'untracked',
          transferredCents: 0,
        },
      },
    });
    renderPage();
    const list = screen.getByRole('list', { name: 'Money in' });
    expect(within(list).getByText('Dec 4 paycheck')).toBeInTheDocument();
    expect(within(list).getByText('From Christmas fund')).toBeInTheDocument();
  });

  it('adds money from a paycheck that starts by the end of the window', async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole('button', { name: 'Add money' }));
    await user.click(screen.getByRole('button', { name: /Paycheck/ }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Dec 18 paycheck',
      'Dec 4 paycheck',
    ]);
    await user.click(screen.getByRole('option', { name: 'Dec 18 paycheck' }));
    await user.type(screen.getByRole('textbox', { name: 'Amount' }), '20000');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.setPaycheckFunding).toHaveBeenCalledWith('xmas', 'p2', 20000, 'planned');
  });

  it('opens the exact funding query row and preserves its current status until saved', async () => {
    useMiniBudgetFundingStore.setState({
      byId: {
        f1: {
          ...meta,
          id: 'f1',
          allowanceId: 'xmas',
          source: 'paycheck',
          periodId: 'p1',
          goalId: null,
          amountCents: 20000,
          transferStatus: 'transferred',
          transferredCents: 20000,
        },
        f2: {
          ...meta,
          id: 'f2',
          allowanceId: 'xmas',
          source: 'paycheck',
          periodId: 'p2',
          goalId: null,
          amountCents: 30000,
          transferStatus: 'untracked',
          transferredCents: 0,
        },
      },
    });
    const { user } = renderPage('/allowances/xmas?funding=f2');
    const sheet = screen.getByRole('dialog', { name: 'Dec 18 paycheck' });
    expect(within(sheet).getByRole('textbox', { name: 'Amount' })).toHaveValue('300.00');
    expect(
      within(sheet).getByText(/never recorded whether this money was moved/i),
    ).toBeInTheDocument();
    expect(actions.setPaycheckFunding).not.toHaveBeenCalled();
    await user.click(within(sheet).getByRole('radio', { name: 'No transfer needed' }));
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(actions.setPaycheckFunding).toHaveBeenCalledWith('xmas', 'p2', 30000, 'notNeeded');
  });

  it.each(['?funding=f1#/allowances/xmas', '#/allowances/xmas?funding=f1'])(
    'opens funding from the hash-router URL %s',
    (url) => {
      useMiniBudgetFundingStore.setState({
        byId: {
          f1: {
            ...meta,
            id: 'f1',
            allowanceId: 'xmas',
            source: 'paycheck',
            periodId: 'p1',
            goalId: null,
            amountCents: 20000,
            transferStatus: 'planned',
            transferredCents: 0,
          },
        },
      });
      const originalUrl = window.location.href;
      window.history.replaceState(null, '', `/${url}`);
      try {
        render(
          <Router hook={useHashLocation}>
            <Route path="/allowances/:id" component={MiniBudgetPage} />
          </Router>,
        );
        expect(screen.getByRole('dialog', { name: 'Dec 4 paycheck' })).toBeInTheDocument();
        expect(screen.getByRole('radio', { name: 'Planned — not transferred yet' })).toBeChecked();
        expect(actions.setPaycheckFunding).not.toHaveBeenCalled();
      } finally {
        window.history.replaceState(null, '', originalUrl);
      }
    },
  );

  it('keeps failed paycheck saves open and visible', async () => {
    actions.setPaycheckFunding.mockRejectedValueOnce(new Error('Could not save funding.'));
    const { user } = renderPage();
    await user.click(screen.getByRole('button', { name: 'Add money' }));
    await user.click(screen.getByRole('button', { name: /Paycheck/ }));
    await user.click(screen.getByRole('option', { name: 'Dec 18 paycheck' }));
    await user.type(screen.getByRole('textbox', { name: 'Amount' }), '20000');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save funding.');
    expect(screen.getByRole('dialog', { name: 'Add money' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Amount' })).toHaveValue('200.00');
  });

  it('pulls money from a savings goal', async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole('button', { name: 'Add money' }));
    await user.click(screen.getByRole('radio', { name: 'Savings' }));
    await user.click(screen.getByRole('button', { name: /Savings goal/ }));
    await user.click(screen.getByRole('option', { name: 'Christmas fund ($500.00 saved)' }));
    await user.type(screen.getByRole('textbox', { name: 'Amount' }), '30000');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.setSavingsFunding).toHaveBeenCalledWith(
      'xmas',
      'g1',
      30000,
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    );
  });
  it('adds a savings top-up without reducing or backdating existing money', async () => {
    useMiniBudgetFundingStore.setState({
      byId: {
        older: {
          ...meta,
          id: 'older',
          allowanceId: 'xmas',
          source: 'savings',
          sourceKind: 'manualSavings',
          periodId: null,
          goalId: 'g1',
          amountCents: 5000,
          availableDate: '2026-10-01',
          transferStatus: 'notNeeded',
          transferredCents: 0,
        },
      },
    });
    const { user } = renderPage();
    await user.click(screen.getByRole('button', { name: 'Add money' }));
    await user.click(screen.getByRole('radio', { name: 'Savings' }));
    await user.click(screen.getByRole('button', { name: /Savings goal/ }));
    await user.click(screen.getByRole('option', { name: 'Christmas fund ($500.00 saved)' }));
    await user.type(screen.getByRole('textbox', { name: 'Amount' }), '2500');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.setSavingsFunding).toHaveBeenCalledWith(
      'xmas',
      'g1',
      7500,
      expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    );
  });

  it('warns when more is planned than the money in', () => {
    useAllowancesStore.setState({ byId: { xmas: christmas({ spendingTargetCents: 50000 }) } });
    renderPage();
    expect(screen.getByText('$100.00 more is planned than the target')).toBeInTheDocument();
  });

  it('requires a target, not funding, for percentages', () => {
    useAllowancesStore.setState({ byId: { xmas: christmas({ spendingTargetCents: null }) } });
    renderPage();
    const choices = screen.getByRole('radiogroup', { name: 'Plan in' });
    expect(within(choices).getByRole('radio', { name: '%' })).toBeDisabled();
    expect(choices).toHaveAccessibleDescription(
      'Set a spending target to plan in percentages. Dollar line amounts stay unchanged.',
    );
  });

  it('switches to planning in percentages', async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole('radio', { name: '%' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ splitMode: 'percent' }));
  });

  it('uses the full total, and can undo it', async () => {
    const add = vi.spyOn(toastQueue, 'add');
    const { user } = renderPage();
    await user.click(screen.getByRole('button', { name: 'Use the full target' }));
    expect(actions.setPlannedAmounts).toHaveBeenCalledWith(
      new Map([
        ['ava', 16667],
        ['ben', 50000],
        ['mom', 33333],
      ]),
    );
    await vi.waitFor(() => expect(add).toHaveBeenCalled());
    const toast = add.mock.calls[0]?.[0] as { message: string; onAction: () => void };
    expect(toast.message).toBe('Planned the full $1,000.00');
    toast.onAction();
    expect(actions.setPlannedAmounts).toHaveBeenLastCalledWith(new Map([['ava', 10000]]));
  });

  it('rescales a group’s lines when its total changes', async () => {
    const { user } = renderPage();
    const field = screen.getByRole('textbox', { name: 'Kids total' });
    await user.clear(field);
    await user.type(field, '80000');
    await user.tab();
    expect(actions.setPlannedAmounts).toHaveBeenCalledWith(
      new Map([
        ['ava', 20000],
        ['ben', 60000],
      ]),
    );
  });

  it('adds a group', async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole('button', { name: 'Add a group' }));
    const dialog = screen.getByRole('dialog', { name: 'Add a group' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Teachers');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(actions.addMiniBudgetGroup).toHaveBeenCalledWith('xmas', 'Teachers');
  });

  it('shows spending that isn’t planned yet', () => {
    usePurchasesStore.setState({ byId: { p2: purchase('p2', 2500, null) } });
    renderPage();
    expect(screen.getByText('Not planned yet: $25.00 spent')).toBeInTheDocument();
  });

  it('switches to a simple, read-only view and back', async () => {
    const { user } = renderPage();
    await user.click(screen.getByRole('tab', { name: 'Simple view' }));
    const kids = screen.getByRole('region', { name: 'Kids' });
    expect(within(kids).getByText('$45.00 spent of $400.00')).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: 'Spending target' })).not.toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Edit' }));
    expect(screen.getByRole('textbox', { name: 'Spending target' })).toBeInTheDocument();
  });

  it('duplicates the plan with a new name and dates, then opens the copy', async () => {
    const { user, location } = renderPage();
    await user.click(screen.getByRole('button', { name: 'Duplicate' }));
    const dialog = screen.getByRole('dialog', { name: 'Duplicate Christmas' });
    expect(dialog).toHaveTextContent('Groups, lines, and planned amounts are copied');
    const name = within(dialog).getByRole('textbox', { name: 'Name' });
    expect(name).toHaveValue('Christmas (copy)');
    await user.clear(name);
    await user.type(name, 'Christmas 2027');
    fireEvent.change(within(dialog).getByLabelText(/Start date/), {
      target: { value: '2027-12-01' },
    });
    fireEvent.change(within(dialog).getByLabelText(/End date/), {
      target: { value: '2027-12-24' },
    });
    expect(within(dialog).queryByRole('button', { name: 'Archive' })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Duplicate' }));
    expect(actions.duplicateMiniBudget).toHaveBeenCalledWith('xmas', {
      name: 'Christmas 2027',
      startDate: '2027-12-01',
      endDate: '2027-12-24',
    });
    await vi.waitFor(() => expect(location.history).toContain('/allowances/copy'));
    expect(save).not.toHaveBeenCalled();
  });

  it('edits the name and dates, and archives it', async () => {
    const { user, location } = renderPage();
    await user.click(screen.getByRole('button', { name: 'Edit details' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit details' });
    const name = within(dialog).getByRole('textbox', { name: 'Name' });
    await user.clear(name);
    await user.type(name, 'Holidays');
    fireEvent.change(within(dialog).getByLabelText(/End date/), { target: { value: '' } });
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Holidays', startDate: '2026-12-01', endDate: null }),
    );

    await user.click(screen.getByRole('button', { name: 'Edit details' }));
    await user.click(screen.getByRole('button', { name: 'Archive' }));
    expect(save).toHaveBeenLastCalledWith(expect.objectContaining({ archived: true }));
    expect(location.history).toContain('/allowances');
  });
});
