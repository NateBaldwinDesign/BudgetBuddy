import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ArchivableList, type ArchivableListProps } from './ArchivableList';

const items = [
  { id: 'pets', name: 'Pets', archived: false },
  { id: 'gas', name: 'Gas', archived: false },
  { id: 'old', name: 'Old stuff', archived: true },
];

function setup(overrides: Partial<ArchivableListProps<(typeof items)[number]>> = {}) {
  const props: ArchivableListProps<(typeof items)[number]> = {
    items,
    label: 'Categories',
    archivedLabel: 'Archived categories',
    onEdit: vi.fn(),
    onRestore: vi.fn(),
    ...overrides,
  };
  render(<ArchivableList {...props} />);
  return props;
}

describe('ArchivableList', () => {
  it('lists active items by name, with archived ones in their own section', () => {
    setup({ subtitle: (item) => (item.id === 'gas' ? 'In use' : undefined) });
    const active = screen.getByRole('list', { name: 'Categories' });
    expect(
      within(active)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['GasIn use', 'Pets']);
    expect(screen.getByRole('heading', { name: 'Archived' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Archived categories' })).toHaveTextContent(
      'Old stuff',
    );
  });

  it('opens an active item and restores an archived one', async () => {
    const props = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Pets' }));
    expect(props.onEdit).toHaveBeenCalledWith(expect.objectContaining({ id: 'pets' }));
    await userEvent.click(screen.getByRole('button', { name: 'Restore' }));
    expect(props.onRestore).toHaveBeenCalledWith(expect.objectContaining({ id: 'old' }));
  });

  it('leaves out a section with nothing in it', () => {
    setup({ items: items.filter((item) => !item.archived) });
    expect(screen.queryByRole('list', { name: 'Archived categories' })).not.toBeInTheDocument();
  });
});
