import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SyncStatusPill } from './SyncStatusPill';

describe('SyncStatusPill', () => {
  it.each([
    ['saved', 'Saved'],
    ['saving', 'Saving…'],
    ['offline', 'Waiting to sync'],
    ['conflict', 'Needs your choice'],
  ] as const)('%s → “%s”', (status, label) => {
    render(<SyncStatusPill status={status} />);
    expect(screen.getByRole('status')).toHaveTextContent(label);
  });

  it('offers a retry when saving failed', async () => {
    const onRetry = vi.fn();
    render(<SyncStatusPill status="error" onRetry={onRetry} />);
    expect(screen.getByRole('status')).toHaveTextContent('Save failed');
    await userEvent.click(screen.getByRole('button', { name: 'Retry saving' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
