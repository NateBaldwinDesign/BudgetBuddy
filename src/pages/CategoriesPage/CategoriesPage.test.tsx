import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCategoriesStore } from '../../data/stores/entityStores';
import { CategoriesPage } from './CategoriesPage';

const category = (id: string, name: string) => ({
  id,
  name,
  archived: false,
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
});

describe('CategoriesPage', () => {
  beforeEach(() => {
    useCategoriesStore.setState({ byId: { c1: category('c1', 'Gas') }, status: 'ready' });
  });

  it('lists categories and saves a new one', async () => {
    const save = vi.fn(() => Promise.resolve(category('c2', 'Pets')));
    useCategoriesStore.setState({ save });
    const user = userEvent.setup();
    render(<CategoriesPage />);
    expect(screen.getByText('Gas')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add a category' }));
    await user.type(screen.getByRole('textbox', { name: /Name/ }), 'Pets');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(save).toHaveBeenCalledWith(expect.objectContaining({ name: 'Pets' }));
  });
});
