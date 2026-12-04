import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ActionMenu } from './ActionMenu';

describe('ActionMenu', () => {
  it('opens from its labeled button and runs the chosen item', async () => {
    const onMove = vi.fn();
    render(
      <ActionMenu
        label="More for Internet"
        items={[{ id: 'next', label: 'Move to next paycheck', onAction: onMove }]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'More for Internet' }));
    await userEvent.click(screen.getByRole('menuitem', { name: /Move to next paycheck/ }));
    expect(onMove).toHaveBeenCalledOnce();
  });

  it('shows a description and keeps disabled items from running', async () => {
    const onMove = vi.fn();
    render(
      <ActionMenu
        label="More"
        items={[
          {
            id: 'previous',
            label: 'Move to previous paycheck',
            description: 'Unmark paid to move it',
            isDisabled: true,
            onAction: onMove,
          },
        ]}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'More' }));
    const item = screen.getByRole('menuitem', { name: /Move to previous paycheck/ });
    expect(item).toHaveTextContent('Unmark paid to move it');
    expect(item).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(item);
    expect(onMove).not.toHaveBeenCalled();
  });
});
