import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Category } from '../../data/schemas';
import { CategoryManager, type CategoryManagerProps } from './CategoryManager';

const category = (id: string, name: string, archived = false): Category => ({
  id,
  name,
  archived,
  flexible: false,
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
});

function setup(overrides: Partial<CategoryManagerProps> = {}) {
  const props: CategoryManagerProps = {
    categories: [
      category('gas', 'Gas'),
      category('pets', 'Pets'),
      category('old', 'Old stuff', true),
    ],
    usedCategoryIds: new Set(['gas']),
    onAdd: vi.fn(),
    onRename: vi.fn(),
    onSetArchived: vi.fn(),
    onRemove: vi.fn(),
    ...overrides,
  };
  render(<CategoryManager {...props} />);
  return props;
}

describe('CategoryManager', () => {
  it('lists active categories by name, with archived ones separate', () => {
    setup();
    const active = screen.getByRole('list', { name: 'Categories' });
    expect(
      within(active)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['GasIn use', 'Pets']);
    expect(
      within(screen.getByRole('list', { name: 'Archived categories' })).getByText('Old stuff'),
    ).toBeInTheDocument();
  });

  it('adds a category and refuses duplicates', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Add a category' }));
    const dialog = screen.getByRole('dialog', { name: 'Add a category' });
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'pets');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(
      within(dialog).getByText('There’s already a category called “pets”'),
    ).toBeInTheDocument();

    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), ' food');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(props.onAdd).toHaveBeenCalledWith('pets food');
  });

  it('renames a category', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Pets' }));
    const input = screen.getByRole('textbox', { name: 'Name' });
    await userEvent.clear(input);
    await userEvent.type(input, 'Pet care');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(props.onRename).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'pets' }),
      'Pet care',
    );
  });

  it('only allows archiving (not removing) a category in use', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('button', { name: /Gas/ }));
    expect(screen.queryByRole('button', { name: 'Remove' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Archive' }));
    expect(props.onSetArchived).toHaveBeenCalledWith(expect.objectContaining({ id: 'gas' }), true);
  });

  it('removes an unused category', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Pets' }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(props.onRemove).toHaveBeenCalledWith(expect.objectContaining({ id: 'pets' }));
  });

  it('restores an archived category', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Restore' }));
    expect(props.onSetArchived).toHaveBeenCalledWith(expect.objectContaining({ id: 'old' }), false);
  });

  describe('with usual amounts', () => {
    const withAmounts = () =>
      setup({
        usualAmounts: new Map([['gas', 12000]]),
        onSetUsualAmount: vi.fn(),
      });

    it('shows each category’s usual amount, or that none is set', () => {
      withAmounts();
      const active = screen.getByRole('list', { name: 'Categories' });
      expect(within(active).getByText('$120.00')).toBeInTheDocument();
      expect(within(active).getByText('Not set')).toBeInTheDocument();
    });

    it('changes a usual amount without renaming', async () => {
      const props = withAmounts();
      await userEvent.click(screen.getByRole('button', { name: /Gas/ }));
      const dialog = screen.getByRole('dialog', { name: 'Edit category' });
      const field = within(dialog).getByRole('textbox', { name: 'Usual amount each paycheck' });
      expect(field).toHaveValue('120.00');
      await userEvent.clear(field);
      await userEvent.type(field, '150');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
      expect(props.onSetUsualAmount).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'gas' }),
        15000,
      );
      expect(props.onRename).not.toHaveBeenCalled();
    });

    it('leaves the usual amount alone when only the name changes', async () => {
      const props = withAmounts();
      await userEvent.click(screen.getByRole('button', { name: /Gas/ }));
      const dialog = screen.getByRole('dialog', { name: 'Edit category' });
      await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), ' money');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
      expect(props.onRename).toHaveBeenCalled();
      expect(props.onSetUsualAmount).not.toHaveBeenCalled();
    });

    it('adds a category with a usual amount', async () => {
      const props = withAmounts();
      await userEvent.click(screen.getByRole('button', { name: 'Add a category' }));
      const dialog = screen.getByRole('dialog', { name: 'Add a category' });
      await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Food');
      await userEvent.type(
        within(dialog).getByRole('textbox', { name: 'Usual amount each paycheck' }),
        '400',
      );
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
      expect(props.onAdd).toHaveBeenCalledWith('Food', 40000);
    });
  });

  describe('with must-have and flexible', () => {
    const withFlexible = () =>
      setup({
        categories: [category('gas', 'Gas'), { ...category('fun', 'Fun'), flexible: true }],
        onSetFlexible: vi.fn(),
      });

    it('labels flexible categories in the list', () => {
      withFlexible();
      const active = screen.getByRole('list', { name: 'Categories' });
      expect(within(active).getByRole('button', { name: /Fun/ })).toHaveTextContent('Flexible');
      expect(within(active).getByRole('button', { name: /Gas/ })).not.toHaveTextContent('Flexible');
    });

    it('marks a category flexible', async () => {
      const props = withFlexible();
      await userEvent.click(screen.getByRole('button', { name: /Gas/ }));
      const dialog = screen.getByRole('dialog', { name: 'Edit category' });
      await userEvent.click(within(dialog).getByRole('switch', { name: 'Flexible' }));
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
      expect(props.onSetFlexible).toHaveBeenCalledWith(
        expect.objectContaining({ id: 'gas' }),
        true,
      );
    });

    it('adds a flexible category', async () => {
      const props = withFlexible();
      await userEvent.click(screen.getByRole('button', { name: 'Add a category' }));
      const dialog = screen.getByRole('dialog', { name: 'Add a category' });
      await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Dates');
      await userEvent.click(within(dialog).getByRole('switch', { name: 'Flexible' }));
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
      expect(props.onAdd).toHaveBeenCalledWith('Dates', undefined, true);
    });
  });

  describe('showing only some categories', () => {
    it('lists only the visible ones, active and archived', () => {
      setup({ visibleIds: new Set(['pets', 'old']) });
      const active = screen.getByRole('list', { name: 'Categories' });
      expect(within(active).queryByText('Gas')).not.toBeInTheDocument();
      expect(within(active).getByText('Pets')).toBeInTheDocument();
      expect(screen.getByRole('list', { name: 'Archived categories' })).toHaveTextContent(
        'Old stuff',
      );
    });

    it('shows the empty state instead of the lists when none are visible', () => {
      setup({ visibleIds: new Set(), emptyState: <p>Nothing matches</p> });
      expect(screen.getByText('Nothing matches')).toBeInTheDocument();
      expect(screen.queryByRole('list', { name: 'Categories' })).not.toBeInTheDocument();
      expect(screen.queryByRole('list', { name: 'Archived categories' })).not.toBeInTheDocument();
    });

    it('still catches a duplicate name among hidden categories', async () => {
      const props = setup({ visibleIds: new Set(['pets']) });
      await userEvent.click(screen.getByRole('button', { name: 'Add a category' }));
      const dialog = screen.getByRole('dialog', { name: 'Add a category' });
      await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'gas');
      await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
      expect(props.onAdd).not.toHaveBeenCalled();
    });
  });
});
