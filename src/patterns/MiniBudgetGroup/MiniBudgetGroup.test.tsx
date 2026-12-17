import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { MiniBudgetGroupSummary } from '../../functions/summarizeMiniBudget';
import { MiniBudgetGroup, type MiniBudgetGroupProps } from './MiniBudgetGroup';

const kids: MiniBudgetGroupSummary = {
  id: 'kids',
  name: 'Kids',
  plannedCents: 30000,
  spentCents: 4500,
  lines: [
    { id: 'ava', name: 'Ava', plannedCents: 10000, spentCents: 4500 },
    { id: 'ben', name: 'Ben', plannedCents: 20000, spentCents: 0 },
  ],
};

function setup(overrides: Partial<MiniBudgetGroupProps> = {}) {
  const props: MiniBudgetGroupProps = {
    group: kids,
    totalCents: 100000,
    splitMode: 'dollars',
    onRename: vi.fn(),
    onRemove: vi.fn(),
    onMakeEven: vi.fn(),
    onSetTotal: vi.fn(),
    onAddLine: vi.fn(),
    onSaveLine: vi.fn(),
    onRemoveLine: vi.fn(),
    ...overrides,
  };
  const user = userEvent.setup();
  render(<MiniBudgetGroup {...props} />);
  return { props, user };
}

describe('MiniBudgetGroup', () => {
  it('keeps dollar planning available when the spending target is unset', () => {
    setup({ totalCents: 0, splitMode: 'percent' });
    expect(screen.getByRole('textbox', { name: /Kids total/ })).toBeInTheDocument();
    expect(screen.queryByRole('textbox', { name: /share/ })).not.toBeInTheDocument();
  });
  it('shows each line with what is planned and spent', () => {
    setup();
    expect(screen.getByRole('heading', { name: 'Kids' })).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: 'Kids total' })).toHaveValue('300.00');
    expect(screen.getByRole('textbox', { name: 'Ava planned' })).toHaveValue('100.00');
    expect(screen.getByText('$45.00 spent')).toBeInTheDocument();
  });

  it('saves a line’s planned amount when you leave the field, not while typing', async () => {
    const { props, user } = setup();
    const field = screen.getByRole('textbox', { name: 'Ava planned' });
    await user.clear(field);
    await user.type(field, '12500');
    expect(props.onSaveLine).not.toHaveBeenCalled();
    await user.tab();
    expect(props.onSaveLine).toHaveBeenCalledWith('ava', { plannedCents: 12500 });
  });

  it('rescales the group when its total changes', async () => {
    const { props, user } = setup();
    const field = screen.getByRole('textbox', { name: 'Kids total' });
    await user.clear(field);
    await user.type(field, '60000');
    await user.tab();
    expect(props.onSetTotal).toHaveBeenCalledWith(60000);
  });

  it('works in percentages of the whole budget', async () => {
    const { props, user } = setup({ splitMode: 'percent' });
    const field = screen.getByRole('textbox', { name: 'Kids share (%)' });
    expect(field).toHaveValue('30');
    await user.clear(field);
    await user.type(field, '45');
    await user.tab();
    expect(props.onSetTotal).toHaveBeenCalledWith(45000);
  });

  it('puts back the old percentage when the entry isn’t a number', async () => {
    const { props, user } = setup({ splitMode: 'percent' });
    const field = screen.getByRole('textbox', { name: 'Kids share (%)' });
    await user.clear(field);
    await user.type(field, 'abc');
    await user.tab();
    expect(props.onSetTotal).not.toHaveBeenCalled();
    expect(field).toHaveValue('30');
  });

  it('only lets you set the group total once it has lines', () => {
    setup({ group: { ...kids, plannedCents: 0, spentCents: 0, lines: [] } });
    expect(screen.queryByRole('textbox', { name: 'Kids total' })).not.toBeInTheDocument();
    expect(screen.getByText('No lines yet.')).toBeInTheDocument();
  });

  it('adds a line', async () => {
    const { props, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Add a line to Kids' }));
    const dialog = screen.getByRole('dialog', { name: 'Add a line' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Cleo');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(props.onAddLine).toHaveBeenCalledWith('Cleo');
  });

  it('renames the group, and makes its lines even', async () => {
    const { props, user } = setup();
    await user.click(screen.getByRole('button', { name: 'More for Kids' }));
    await user.click(screen.getByRole('menuitem', { name: /Rename/ }));
    const dialog = screen.getByRole('dialog', { name: 'Rename group' });
    const name = within(dialog).getByRole('textbox', { name: 'Name' });
    await user.clear(name);
    await user.type(name, 'Children');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(props.onRename).toHaveBeenCalledWith('Children');

    await user.click(screen.getByRole('button', { name: 'More for Kids' }));
    await user.click(screen.getByRole('menuitem', { name: /Make lines even/ }));
    expect(props.onMakeEven).toHaveBeenCalled();
  });

  it('asks before removing a line, saying where its purchases go', async () => {
    const { props, user } = setup();
    await user.click(screen.getByRole('button', { name: 'More for Ava' }));
    await user.click(screen.getByRole('menuitem', { name: /Remove/ }));
    const dialog = screen.getByRole('dialog', { name: 'Remove Ava?' });
    expect(dialog).toHaveTextContent('Not planned yet');
    await user.click(within(dialog).getByRole('button', { name: 'Remove' }));
    expect(props.onRemoveLine).toHaveBeenCalledWith('ava');
  });

  it('asks before removing the group', async () => {
    const { props, user } = setup();
    await user.click(screen.getByRole('button', { name: 'More for Kids' }));
    await user.click(screen.getByRole('menuitem', { name: /Remove/ }));
    const dialog = screen.getByRole('dialog', { name: 'Remove Kids?' });
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(props.onRemove).not.toHaveBeenCalled();
  });

  it('refuses a blank name', async () => {
    const { props, user } = setup();
    await user.click(screen.getByRole('button', { name: 'Add a line to Kids' }));
    const dialog = screen.getByRole('dialog', { name: 'Add a line' });
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(within(dialog).getByText('Add a name.')).toBeInTheDocument();
    expect(props.onAddLine).not.toHaveBeenCalled();
  });
});
