import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BillOccurrence } from '../../data/schemas';
import {
  useBillOccurrencesStore,
  useBillsStore,
  usePayPeriodsStore,
} from '../../data/stores/entityStores';
import { SheetCheckPage } from './SheetCheckPage';

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const occurrence = (id: string, extra: Partial<BillOccurrence>): BillOccurrence => ({
  ...meta,
  id,
  itemId: id,
  itemKind: 'bill',
  name: id,
  categoryId: 'cat',
  dueDate: '2026-12-10',
  originalDueDate: '2026-12-10',
  periodId: 'p1',
  plannedAmountCents: 7500,
  actualAmountCents: null,
  isPaid: false,
  paidDate: null,
  paidBy: null,
  locked: false,
  plannedPayoff: false,
  notes: '',
  ...extra,
});

describe('SheetCheckPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 12));
    usePayPeriodsStore.setState({
      byId: {
        p1: {
          ...meta,
          id: 'p1',
          startDate: '2026-12-04',
          endDate: '2026-12-17',
          leftoverChoice: null,
          leftoverAmountCents: null,
          carryoverCents: null,
          balanceCorrectionCents: null,
          status: 'open',
        },
      },
    });
    useBillsStore.setState({ byId: {} });
    useBillOccurrencesStore.setState({
      byId: {
        net: occurrence('net', { name: 'Comcast' }),
        rent: occurrence('rent', { name: 'Rent', plannedAmountCents: 110000 }),
        phone: occurrence('phone', { name: 'Verizon' }),
      },
    });
  });
  afterEach(() => vi.useRealTimers());

  it('compares pasted rows with this paycheck’s bills', async () => {
    const user = userEvent.setup();
    render(<SheetCheckPage />);
    await user.click(screen.getByRole('textbox', { name: /Rows from your sheet/ }));
    await user.paste(
      [
        'Due Date\tAuto Pay\tAmount\tCompany\tCategory\tPaid',
        '12/10\tFALSE\t$75.00\tComcast\tInternet\tFALSE',
        '12/10\tFALSE\t$1,200.00\tRent\tHousing\tFALSE',
        '12/10\tFALSE\t$40.00\tGym\tFun\tFALSE',
      ].join('\n'),
    );
    const different = screen.getByRole('region', { name: '1 different' });
    expect(within(different).getByText('Rent')).toBeInTheDocument();
    expect(
      within(different).getByText('Amount: sheet $1,200.00 · app $1,100.00'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: '1 only in the sheet' })).getByText('Gym'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: '1 only in the app' })).getByText('Verizon'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: '1 match' })).getByText('Comcast'),
    ).toBeInTheDocument();
  });

  it('lists rows it couldn’t read', async () => {
    const user = userEvent.setup();
    render(<SheetCheckPage />);
    await user.click(screen.getByRole('textbox', { name: /Rows from your sheet/ }));
    await user.paste('soon\tFALSE\t$75\tComcast');
    expect(
      within(screen.getByRole('status')).getByText('soon FALSE $75 Comcast'),
    ).toBeInTheDocument();
  });

  it('explains how to copy rows before anything is pasted', () => {
    render(<SheetCheckPage />);
    expect(screen.getByText(/Due Date through Paid/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /match/ })).not.toBeInTheDocument();
  });
});
