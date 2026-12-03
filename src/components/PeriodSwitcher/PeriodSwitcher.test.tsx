import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PeriodSwitcher } from './PeriodSwitcher';

const periods = [
  { id: 'a', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'b', startDate: '2026-12-18', endDate: '2026-12-31' },
  { id: 'c', startDate: '2027-01-01', endDate: '2027-01-14' },
];

describe('PeriodSwitcher', () => {
  it('shows the dates and where the period sits', () => {
    render(<PeriodSwitcher periods={periods} value="b" currentId="a" onChange={vi.fn()} />);
    expect(screen.getByText('Dec 18 – Dec 31')).toBeInTheDocument();
    expect(screen.getByText('Next paycheck')).toBeInTheDocument();
  });

  it('steps with the arrow buttons', async () => {
    const onChange = vi.fn();
    render(<PeriodSwitcher periods={periods} value="b" onChange={onChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Next pay period' }));
    await userEvent.click(screen.getByRole('button', { name: 'Previous pay period' }));
    expect(onChange.mock.calls).toEqual([['c'], ['a']]);
  });

  it('disables arrows at either end', () => {
    render(<PeriodSwitcher periods={periods} value="a" onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Previous pay period' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next pay period' })).toBeEnabled();
  });

  it('moves forward on a left swipe and ignores up-and-down scrolling', () => {
    const onChange = vi.fn();
    render(<PeriodSwitcher periods={periods} value="b" onChange={onChange} />);
    const nav = screen.getByRole('navigation', { name: 'Pay periods' });
    fireEvent.pointerDown(nav, { clientX: 200, clientY: 10 });
    fireEvent.pointerUp(nav, { clientX: 100, clientY: 20 });
    fireEvent.pointerDown(nav, { clientX: 200, clientY: 10 });
    fireEvent.pointerUp(nav, { clientX: 120, clientY: 200 });
    expect(onChange.mock.calls).toEqual([['c']]);
  });
});
