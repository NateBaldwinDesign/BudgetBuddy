import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BalanceSuggestion } from '../../functions/suggestBalance';
import { BalancePage } from './BalancePage';

const move = {
  itemId: 'mortgage',
  name: 'Mortgage',
  amountCents: 150000,
  fromPeriodId: 'p2',
  toPeriodId: 'p1',
  dueDate: '2026-12-20',
  payBy: '2026-12-20',
};
const suggestion: BalanceSuggestion = {
  moves: [move],
  before: [
    { periodId: 'p1', startDate: '2026-12-04', totalCents: 0 },
    { periodId: 'p2', startDate: '2026-12-18', totalCents: 150000 },
  ],
  after: [
    { periodId: 'p1', startDate: '2026-12-04', totalCents: 150000 },
    { periodId: 'p2', startDate: '2026-12-18', totalCents: 0 },
  ],
};
const actions = vi.hoisted(() => ({
  suggestBillBalance: vi.fn(),
  applyBalanceMoves: vi.fn(),
}));
vi.mock('../../data/stores/balanceActions', () => actions);
const navigate = vi.hoisted(() => vi.fn());
vi.mock('wouter', async (importOriginal) => ({
  ...(await importOriginal<typeof import('wouter')>()),
  useLocation: () => ['/bills/balance', navigate],
}));

describe('BalancePage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    actions.suggestBillBalance.mockReturnValue(suggestion);
    actions.applyBalanceMoves.mockResolvedValue(undefined);
  });

  it('applies the chosen moves and confirms', async () => {
    render(<BalancePage />);
    await userEvent.click(screen.getByRole('button', { name: 'Apply 1 change' }));
    expect(actions.applyBalanceMoves).toHaveBeenCalledWith([move]);
    expect(await screen.findByRole('status')).toHaveTextContent('Moved 1 bill');
  });

  it('goes back to bills without changes', async () => {
    render(<BalancePage />);
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(navigate).toHaveBeenCalledWith('/bills');
    expect(actions.applyBalanceMoves).not.toHaveBeenCalled();
  });

  describe('choosing paychecks', () => {
    const threePaychecks: BalanceSuggestion = {
      moves: [],
      before: [
        { periodId: 'p1', startDate: '2026-12-04', totalCents: 0 },
        { periodId: 'p2', startDate: '2026-12-18', totalCents: 150000 },
        { periodId: 'p3', startDate: '2027-01-01', totalCents: 20000 },
      ],
      after: [],
    };

    beforeEach(() => {
      actions.suggestBillBalance.mockImplementation(
        (_today: string, periodIds?: ReadonlySet<string>) =>
          periodIds ? suggestion : threePaychecks,
      );
    });

    it('starts with every paycheck chosen, showing its bill total', () => {
      render(<BalancePage />);
      const picker = screen.getByRole('group', { name: 'Which paychecks?' });
      expect(within(picker).getAllByRole('checkbox')).toHaveLength(3);
      expect(within(picker).getByRole('checkbox', { name: /Dec 18 paycheck/ })).toBeChecked();
      expect(within(picker).getByText('$1,500.00 in bills')).toBeInTheDocument();
      expect(actions.suggestBillBalance).toHaveBeenLastCalledWith(
        expect.any(String),
        new Set(['p1', 'p2', 'p3']),
      );
    });

    it('balances just the paychecks we keep checked', async () => {
      render(<BalancePage />);
      await userEvent.click(screen.getByRole('checkbox', { name: /Jan 1 paycheck/ }));
      expect(actions.suggestBillBalance).toHaveBeenLastCalledWith(
        expect.any(String),
        new Set(['p1', 'p2']),
      );
    });

    it('asks for at least 2 paychecks', async () => {
      render(<BalancePage />);
      await userEvent.click(screen.getByRole('checkbox', { name: /Jan 1 paycheck/ }));
      await userEvent.click(screen.getByRole('checkbox', { name: /Dec 18 paycheck/ }));
      expect(screen.getByText('Pick at least 2 paychecks to balance.')).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Apply/ })).not.toBeInTheDocument();
    });
  });
});
