import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IncomeEntry } from '../../data/schemas';
import { IncomePaymentSheet } from './IncomePaymentSheet';

const actions = vi.hoisted(() => ({ editIncomePayment: vi.fn() }));
vi.mock('../../data/stores/payPeriodActions', () => actions);

const entry: IncomeEntry = {
  id: 'pay',
  sourceId: 'job',
  source: 'paycheck',
  name: 'Paycheck',
  date: '2026-12-04',
  periodId: 'pay-2026-12-04',
  expectedCents: 250000,
  actualCents: null,
  isReceived: false,
  notes: '',
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};

describe('IncomePaymentSheet', () => {
  beforeEach(() => {
    actions.editIncomePayment.mockReset().mockResolvedValue(null);
  });

  it('can open marked received with an amount from the bank, keeping the date', async () => {
    render(<IncomePaymentSheet entry={entry} receivedCents={248712} onClose={vi.fn()} />);
    expect(screen.getByRole('switch', { name: 'Received' })).toBeChecked();
    expect(screen.getByRole('textbox', { name: 'Amount received' })).toHaveValue('2,487.12');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(actions.editIncomePayment).toHaveBeenCalledWith('pay', {
      date: '2026-12-04',
      amountCents: 248712,
      isReceived: true,
    });
  });
});
