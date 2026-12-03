import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { UpdatePrompt } from './UpdatePrompt';

describe('UpdatePrompt', () => {
  it('stays hidden until an update is ready', () => {
    render(<UpdatePrompt isUpdateReady={false} onReload={vi.fn()} onDismiss={vi.fn()} />);
    expect(screen.queryByText(/update available/i)).not.toBeInTheDocument();
  });

  it('reloads or dismisses on request', async () => {
    const onReload = vi.fn();
    const onDismiss = vi.fn();
    render(<UpdatePrompt isUpdateReady onReload={onReload} onDismiss={onDismiss} />);
    expect(screen.getByRole('status')).toHaveTextContent(/update available/i);
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(onReload).toHaveBeenCalledOnce();
    await userEvent.click(screen.getByRole('button', { name: 'Later' }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
