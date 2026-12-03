import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ConflictRecord } from '../../data/storage/database';
import { SyncIssuesView } from './SyncIssuesView';

const conflict: ConflictRecord = {
  id: 'bills_b1_amountCents',
  entity: 'bills',
  entityId: 'b1',
  itemName: 'Netflix',
  field: 'amountCents',
  ourValue: 1549,
  theirValue: 1799,
  theirUpdatedBy: 'sarah@example.com',
  detectedAt: '2026-12-04T10:00:00.000Z',
};

describe('SyncIssuesView', () => {
  it('shows nothing when there are no issues', () => {
    const { container } = render(
      <SyncIssuesView conflicts={[]} needsAttention={[]} onResolve={vi.fn()} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('shows each conflict with readable labels and values, and reports the choice', async () => {
    const onResolve = vi.fn();
    render(<SyncIssuesView conflicts={[conflict]} needsAttention={[]} onResolve={onResolve} />);

    expect(screen.getByRole('article', { name: 'Netflix: Amount' })).toBeInTheDocument();
    expect(screen.getByText('$15.49')).toBeInTheDocument();
    expect(screen.getByText(/sarah’s change/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Keep mine' }));
    expect(onResolve).toHaveBeenCalledWith(conflict, 'mine');
  });

  it('shows unreadable sheet rows', () => {
    render(
      <SyncIssuesView
        conflicts={[]}
        needsAttention={[{ tab: 'Bills', rowNumber: 3, message: 'Amount: bad' }]}
        onResolve={vi.fn()}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Sheet needs attention' })).toBeInTheDocument();
  });
});
