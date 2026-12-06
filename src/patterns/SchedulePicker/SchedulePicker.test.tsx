import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Schedule } from '../../data/schemas';
import { SchedulePicker } from './SchedulePicker';

function Harness({ start, onChange }: { start: Schedule; onChange?: (s: Schedule) => void }) {
  const [value, setValue] = useState(start);
  return (
    <SchedulePicker
      value={value}
      fallbackDate="2026-12-04"
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

describe('SchedulePicker', () => {
  it('shows a plain-English summary', () => {
    render(<Harness start={{ kind: 'monthlyOnDay', day: 5 }} />);
    expect(screen.getByText('Monthly on the 5th')).toBeInTheDocument();
  });

  it('switches kinds and shows the matching fields', async () => {
    const onChange = vi.fn();
    render(<Harness start={{ kind: 'monthlyOnDay', day: 5 }} onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: /Repeats/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Every few weeks' }));
    expect(onChange).toHaveBeenLastCalledWith({
      kind: 'interval',
      every: 2,
      unit: 'week',
      startDate: '2026-12-04',
    });
    expect(screen.getByLabelText('Every how many weeks')).toHaveValue(2);
    expect(screen.getByText('Every 2 weeks')).toBeInTheDocument();
  });

  it('changes how many weeks apart', async () => {
    const onChange = vi.fn();
    render(
      <Harness
        start={{ kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' }}
        onChange={onChange}
      />,
    );
    const field = screen.getByLabelText('Every how many weeks');
    await userEvent.clear(field);
    await userEvent.type(field, '3');
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ every: 3 }));
  });

  it('changes how many months apart, up to 12', async () => {
    const onChange = vi.fn();
    render(
      <Harness
        start={{ kind: 'everyFewMonths', months: 3, startDate: '2027-01-15' }}
        onChange={onChange}
      />,
    );
    const field = screen.getByLabelText('Every how many months');
    await userEvent.clear(field);
    await userEvent.type(field, '2');
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ months: 2 }));
    expect(screen.getByText('Every 2 months from Jan 15, 2027')).toBeInTheDocument();
    await userEvent.type(field, '0');
    expect(screen.getByText('Enter a number from 1 to 12')).toBeInTheDocument();
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ months: 2 }));
  });

  it('updates the months box when picking Yearly', async () => {
    render(<Harness start={{ kind: 'everyFewMonths', months: 2, startDate: '2027-01-15' }} />);
    await userEvent.click(screen.getByRole('button', { name: /Repeats/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Yearly' }));
    expect(screen.getByLabelText('Every how many months')).toHaveValue(12);
  });
});
