import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PayCalendarPreview } from '../../data/stores/payCalendarActions';
import { PayCalendarPage } from './PayCalendarPage';

const preview: PayCalendarPreview = {
  year: 2027,
  dates: ['2027-01-01', '2027-01-15'],
  today: '2026-12-10',
  revision: 'reviewed',
  save: [{ id: 'new', startDate: '2027-01-15', endDate: '2027-01-28' }],
  remove: [],
  skippedDates: [],
  problems: [],
  income: [],
  bills: [],
};
const previewCalendar = vi.fn().mockResolvedValue(preview);
const applyCalendar = vi.fn().mockResolvedValue(undefined);
const renderPage = () =>
  render(<PayCalendarPage previewCalendar={previewCalendar} applyCalendar={applyCalendar} />);
const pasteDates = (text = '1/1/2027\n1/15/2027') =>
  fireEvent.change(screen.getByLabelText('Paydays'), { target: { value: text } });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 11, 10));
  previewCalendar.mockReset().mockResolvedValue(preview);
  applyCalendar.mockReset().mockResolvedValue(undefined);
});
afterEach(() => vi.useRealTimers());

describe('PayCalendarPage', () => {
  it('requires a year-scoped review and a separate confirmation before saving', async () => {
    renderPage();
    expect(screen.getByLabelText('Calendar year')).toHaveValue('2027');
    pasteDates();
    expect(applyCalendar).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Review calendar' }));
    expect(previewCalendar).toHaveBeenCalledWith(['2027-01-01', '2027-01-15'], 2027, '2026-12-10');
    expect(
      await screen.findByRole('heading', { name: 'Review 2027 calendar' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Jan 15, 2027.*Jan 28, 2027/)).toBeInTheDocument();
    expect(applyCalendar).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Save reviewed calendar' }));
    expect(applyCalendar).toHaveBeenCalledWith(preview, '2026-12-10');
    expect(await screen.findByText(/Calendar saved on this device/)).toBeInTheDocument();
  });

  it('does not silently skip unreadable lines or dates outside the chosen year', async () => {
    renderPage();
    pasteDates('12/18/2026\nJan 1, 2027\nbonus day');
    await userEvent.click(screen.getByRole('button', { name: 'Review calendar' }));
    expect(screen.getByRole('alert')).toHaveTextContent(/2027/);
    expect(screen.getByText('Line 3: “bonus day”')).toBeInTheDocument();
    expect(previewCalendar).not.toHaveBeenCalled();
    expect(applyCalendar).not.toHaveBeenCalled();
  });

  it('shows conflicts without offering a destructive override', async () => {
    previewCalendar.mockResolvedValue({
      ...preview,
      problems: ['This paycheck has an existing budget.'],
    });
    renderPage();
    pasteDates();
    await userEvent.click(screen.getByRole('button', { name: 'Review calendar' }));
    expect(await screen.findByText('This paycheck has an existing budget.')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Save reviewed calendar' }),
    ).not.toBeInTheDocument();
    expect(applyCalendar).not.toHaveBeenCalled();
  });

  it.each(['Paydays', 'Calendar year'])(
    'invalidates the preview when %s changes',
    async (label) => {
      renderPage();
      pasteDates();
      await userEvent.click(screen.getByRole('button', { name: 'Review calendar' }));
      await screen.findByRole('button', { name: 'Save reviewed calendar' });
      fireEvent.change(screen.getByLabelText(label), {
        target: { value: label === 'Paydays' ? '1/29/2027' : '2028' },
      });
      expect(
        screen.queryByRole('button', { name: 'Save reviewed calendar' }),
      ).not.toBeInTheDocument();
      expect(applyCalendar).not.toHaveBeenCalled();
    },
  );

  it('cancels a preview without saving', async () => {
    renderPage();
    pasteDates();
    await userEvent.click(screen.getByRole('button', { name: 'Review calendar' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel review' }));
    expect(
      screen.queryByRole('button', { name: 'Save reviewed calendar' }),
    ).not.toBeInTheDocument();
    expect(applyCalendar).not.toHaveBeenCalled();
  });

  it('reports a failed save and requires another review', async () => {
    applyCalendar.mockRejectedValue(new Error('Your budget changed. Review the calendar again.'));
    renderPage();
    pasteDates();
    await userEvent.click(screen.getByRole('button', { name: 'Review calendar' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Save reviewed calendar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Your budget changed.');
    expect(
      screen.queryByRole('button', { name: 'Save reviewed calendar' }),
    ).not.toBeInTheDocument();
  });

  it('reads an uploaded file but does not apply it automatically', async () => {
    renderPage();
    const file = new File(['Date,Amount\n1/15/2027,3200'], 'paydays.csv', { type: 'text/csv' });
    await userEvent.upload(screen.getByLabelText(/choose a file/), file);
    expect(await screen.findByRole('heading', { name: '1 upcoming payday' })).toBeInTheDocument();
    expect(applyCalendar).not.toHaveBeenCalled();
  });
});
