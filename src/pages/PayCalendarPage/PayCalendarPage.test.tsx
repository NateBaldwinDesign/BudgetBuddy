import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PayCalendarPage } from './PayCalendarPage';

const actions = vi.hoisted(() => ({ applyPayCalendarDates: vi.fn() }));
vi.mock('../../data/stores/payPeriodActions', () => actions);

describe('PayCalendarPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 10));
    vi.clearAllMocks();
  });
  afterEach(() => vi.useRealTimers());

  it('previews pasted dates, skipping past ones and unreadable lines', async () => {
    render(<PayCalendarPage />);
    fireEvent.change(screen.getByLabelText('Paydays'), {
      target: { value: '12/4/2026\n12/18/2026\nbonus day\nJan 1, 2027' },
    });
    expect(screen.getByRole('heading', { name: '2 upcoming paydays' })).toBeInTheDocument();
    expect(screen.getByText('Dec 18, 2026')).toBeInTheDocument();
    expect(screen.getByText('Skipping 1 date that already passed.')).toBeInTheDocument();
    expect(screen.getByText('Line 3: “bonus day”')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Use these paydays' }));
    expect(actions.applyPayCalendarDates).toHaveBeenCalledWith(
      ['2026-12-18', '2027-01-01'],
      '2026-12-10',
    );
  });

  it('reads an uploaded file', async () => {
    render(<PayCalendarPage />);
    const file = new File(['Date,Amount\n12/18/2026,3200'], 'paydays.csv', { type: 'text/csv' });
    await userEvent.upload(screen.getByLabelText(/choose a file/), file);
    expect(await screen.findByRole('heading', { name: '1 upcoming payday' })).toBeInTheDocument();
  });
});
