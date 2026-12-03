import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Plus } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';
import { IconButton } from './IconButton';

describe('IconButton', () => {
  it('uses its label as the accessible name', async () => {
    const onPress = vi.fn();
    render(<IconButton label="Add bill" icon={Plus} onPress={onPress} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add bill' }));
    expect(onPress).toHaveBeenCalledOnce();
  });
});
