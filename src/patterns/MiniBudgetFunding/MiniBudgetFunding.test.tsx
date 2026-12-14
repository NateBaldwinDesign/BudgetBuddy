import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MiniBudgetFunding, type MiniBudgetFundingProps } from './MiniBudgetFunding';

const props = (extra: Partial<MiniBudgetFundingProps> = {}): MiniBudgetFundingProps => ({
  rows: [
    { id: 'f1', source: 'paycheck', sourceId: 'p1', label: 'Dec 4 paycheck', cents: 20000 },
    { id: 'f2', source: 'savings', sourceId: 'g1', label: 'From Christmas fund', cents: 30000 },
  ],
  paychecks: [
    { value: 'p1', label: 'Dec 4 paycheck' },
    { value: 'p2', label: 'Dec 18 paycheck' },
  ],
  goals: [{ value: 'g1', label: 'Christmas fund ($500.00 saved)' }],
  onSave: vi.fn(),
  onRemove: vi.fn(),
  ...extra,
});

describe('MiniBudgetFunding', () => {
  it('lists money from paychecks and savings', () => {
    render(<MiniBudgetFunding {...props()} />);
    const list = screen.getByRole('list', { name: 'Money in' });
    expect(within(list).getByText('Dec 4 paycheck')).toBeInTheDocument();
    expect(within(list).getByText('$200.00')).toBeInTheDocument();
    expect(within(list).getByText('From Christmas fund')).toBeInTheDocument();
  });

  it('says when nothing is coming in yet', () => {
    render(<MiniBudgetFunding {...props({ rows: [] })} />);
    expect(screen.getByText('No money from paychecks or savings yet.')).toBeInTheDocument();
  });

  it('adds money from a paycheck it is not already using', async () => {
    const onSave = vi.fn();
    render(<MiniBudgetFunding {...props({ onSave })} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add money' }));
    const sheet = screen.getByRole('dialog', { name: 'Add money' });
    expect(
      within(sheet).getByText(/Saving up over many paychecks\? Use a Savings goal/),
    ).toBeInTheDocument();
    const save = within(sheet).getByRole('button', { name: 'Save' });
    expect(save).toBeDisabled();
    await userEvent.click(within(sheet).getByRole('button', { name: /Paycheck/ }));
    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual(['Dec 18 paycheck']);
    await userEvent.click(screen.getByRole('option', { name: 'Dec 18 paycheck' }));
    await userEvent.type(within(sheet).getByLabelText('Amount'), '15000');
    await userEvent.click(save);
    expect(onSave).toHaveBeenCalledWith({ source: 'paycheck', sourceId: 'p2', cents: 15000 });
  });

  it('pulls money from a savings goal', async () => {
    const onSave = vi.fn();
    render(<MiniBudgetFunding {...props({ rows: [], onSave })} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add money' }));
    const sheet = screen.getByRole('dialog', { name: 'Add money' });
    await userEvent.click(within(sheet).getByRole('radio', { name: 'Savings' }));
    await userEvent.click(within(sheet).getByRole('button', { name: /Savings goal/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Christmas fund ($500.00 saved)' }));
    await userEvent.type(within(sheet).getByLabelText('Amount'), '30000');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith({ source: 'savings', sourceId: 'g1', cents: 30000 });
  });

  it('changes or removes money already coming in', async () => {
    const onSave = vi.fn();
    const onRemove = vi.fn();
    render(<MiniBudgetFunding {...props({ onSave, onRemove })} />);
    await userEvent.click(screen.getByRole('button', { name: /From Christmas fund/ }));
    const sheet = screen.getByRole('dialog', { name: 'From Christmas fund' });
    const amount = within(sheet).getByLabelText('Amount');
    await userEvent.clear(amount);
    await userEvent.type(amount, '10000');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith({ source: 'savings', sourceId: 'g1', cents: 10000 });

    await userEvent.click(screen.getByRole('button', { name: /Dec 4 paycheck/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onRemove).toHaveBeenCalledWith('f1');
  });
});
