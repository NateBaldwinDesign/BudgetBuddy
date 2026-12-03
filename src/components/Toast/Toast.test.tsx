import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { UNSTABLE_ToastQueue as ToastQueue } from 'react-aria-components';
import { describe, expect, it, vi } from 'vitest';
import { ToastRegion } from './Toast';
import type { ToastContent } from './toastQueue';

describe('ToastRegion', () => {
  it('shows a notice and runs its action, then closes it', async () => {
    const queue = new ToastQueue<ToastContent>();
    const onAction = vi.fn();
    render(<ToastRegion queue={queue} />);
    act(() => {
      queue.add({ message: 'Internet was paid by auto-pay', actionLabel: 'Undo', onAction });
    });
    expect(screen.getByText('Internet was paid by auto-pay')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    expect(onAction).toHaveBeenCalled();
    expect(screen.queryByText('Internet was paid by auto-pay')).not.toBeInTheDocument();
  });

  it('can be dismissed', async () => {
    const queue = new ToastQueue<ToastContent>();
    render(<ToastRegion queue={queue} />);
    act(() => {
      queue.add({ message: 'Saved' });
    });
    await userEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    expect(screen.queryByText('Saved')).not.toBeInTheDocument();
  });
});
