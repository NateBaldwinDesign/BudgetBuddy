import { render, screen } from '@testing-library/react';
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
  useLocation: () => ['/plan/balance', navigate],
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

  it('goes back to the plan without changes', async () => {
    render(<BalancePage />);
    await userEvent.click(screen.getByRole('button', { name: 'Not now' }));
    expect(navigate).toHaveBeenCalledWith('/plan');
    expect(actions.applyBalanceMoves).not.toHaveBeenCalled();
  });
});
