import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BillRow } from './BillRow';

const renderRow = (props: Partial<Parameters<typeof BillRow>[0]> = {}) =>
  render(
    <ul>
      <BillRow name="Internet" dueDate="2026-12-10" amountCents={7500} {...props} />
    </ul>,
  );

describe('BillRow', () => {
  it('shows the name, due date, category, and amount as separate details', () => {
    renderRow({ categoryName: 'Internet bills' });
    expect(screen.getByText('Internet')).toBeInTheDocument();
    expect(screen.getByText('Due Dec 10')).toBeInTheDocument();
    expect(screen.getByText('Internet bills')).toBeInTheDocument();
    expect(screen.getByText('$75.00')).toBeInTheDocument();
  });

  it('gives auto-pay its own badge color', () => {
    renderRow({ isAutoPay: true });
    expect(screen.getByText('Auto-pay')).toHaveClass('badge--secondary');
  });

  it('marks estimated amounts and shows status badges', () => {
    renderRow({ isEstimated: true, isAutoPay: true, isOverdue: true, isLocked: true });
    expect(screen.getByText('≈ $75.00')).toBeInTheDocument();
    for (const label of ['Estimated', 'Auto-pay', 'Overdue', 'Locked'])
      expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('shows Paid instead of Overdue once paid', () => {
    renderRow({ isPaid: true, isOverdue: true });
    expect(screen.getByText('Paid')).toBeInTheDocument();
    expect(screen.queryByText('Overdue')).not.toBeInTheDocument();
  });

  it('opens details when tapped', async () => {
    const onPress = vi.fn();
    renderRow({ onPress });
    await userEvent.click(screen.getByRole('button', { name: /Internet/ }));
    expect(onPress).toHaveBeenCalled();
  });

  it('has a paid checkbox beside the row when it can be marked paid', async () => {
    const onTogglePaid = vi.fn();
    renderRow({ onTogglePaid, onPress: () => {} });
    await userEvent.click(screen.getByRole('checkbox', { name: 'Mark Internet paid' }));
    expect(onTogglePaid).toHaveBeenCalledWith(true);
  });

  it('labels a bill planned to be paid off without greying it out or hiding overdue', () => {
    renderRow({ isPayoffPlanned: true, isOverdue: true });
    expect(screen.getByText('Paying off')).toBeInTheDocument();
    expect(screen.getByText('Overdue')).toBeInTheDocument();
    expect(screen.getByRole('listitem')).not.toHaveClass('list-row--muted');
  });

  it('labels a bill moved to another date', () => {
    renderRow({ isMoved: true, isLocked: true });
    expect(screen.getByText('Moved')).toBeInTheDocument();
    expect(screen.queryByText('Locked')).not.toBeInTheDocument();
  });

  it('has a "more" menu at the far right when it has actions', async () => {
    const onMove = vi.fn();
    renderRow({ actions: [{ id: 'next', label: 'Move to next paycheck', onAction: onMove }] });
    await userEvent.click(screen.getByRole('button', { name: 'More for Internet' }));
    await userEvent.click(screen.getByRole('menuitem', { name: /Move to next paycheck/ }));
    expect(onMove).toHaveBeenCalledOnce();
  });

  it('has no "more" menu without actions', () => {
    renderRow();
    expect(screen.queryByRole('button', { name: 'More for Internet' })).not.toBeInTheDocument();
  });
});
