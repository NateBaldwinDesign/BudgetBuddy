import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BottomSheet } from './BottomSheet';

describe('BottomSheet', () => {
  it('shows a titled dialog with its content and footer', () => {
    render(
      <BottomSheet
        title="Rename category"
        isOpen
        onOpenChange={vi.fn()}
        footer={<button>Save</button>}
      >
        <p>Body</p>
      </BottomSheet>,
    );
    expect(screen.getByRole('dialog', { name: 'Rename category' })).toHaveTextContent('Body');
    expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument();
  });

  it('closes with the close button or Escape', async () => {
    const onOpenChange = vi.fn();
    render(
      <BottomSheet title="Details" isOpen onOpenChange={onOpenChange}>
        <p>Body</p>
      </BottomSheet>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    onOpenChange.mockClear();
    await userEvent.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders nothing when closed', () => {
    render(
      <BottomSheet title="Details" isOpen={false} onOpenChange={vi.fn()}>
        <p>Body</p>
      </BottomSheet>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
