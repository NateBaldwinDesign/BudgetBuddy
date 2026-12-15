import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MiniBudgetFunding, type MiniBudgetFundingProps } from './MiniBudgetFunding';

const paycheckRow = {
  id: 'f1',
  source: 'paycheck',
  sourceId: 'p1',
  label: 'Dec 4 paycheck',
  cents: 20000,
} as const;

const props = (extra: Partial<MiniBudgetFundingProps> = {}): MiniBudgetFundingProps => ({
  rows: [
    paycheckRow,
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
      within(sheet).getByRole('radio', { name: 'Planned — not transferred yet' }),
    ).toBeChecked();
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
    expect(onSave).toHaveBeenCalledWith({
      source: 'paycheck',
      sourceId: 'p2',
      cents: 15000,
      transferStatus: 'planned',
    });
  });

  it('pulls money from a savings goal', async () => {
    const onSave = vi.fn();
    render(<MiniBudgetFunding {...props({ rows: [], onSave })} />);
    await userEvent.click(screen.getByRole('button', { name: 'Add money' }));
    const sheet = screen.getByRole('dialog', { name: 'Add money' });
    await userEvent.click(within(sheet).getByRole('radio', { name: 'Savings' }));
    expect(within(sheet).queryByRole('radiogroup', { name: 'Transfer status' })).toBeNull();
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

  it.each([
    ['planned', 'Planned — not transferred yet'],
    ['transferred', 'Transferred'],
    ['notNeeded', 'No transfer needed'],
    ['untracked', 'Transfer status needs checking'],
  ] as const)(
    'shows and preserves %s when opening a paycheck row',
    async (transferStatus, label) => {
      const onSave = vi.fn();
      const row = { ...paycheckRow, transferStatus };
      render(<MiniBudgetFunding {...props({ rows: [row], onSave })} />);
      expect(screen.getByText(label)).toBeInTheDocument();
      await userEvent.click(screen.getByRole('button', { name: /Dec 4 paycheck/ }));
      const sheet = screen.getByRole('dialog', { name: 'Dec 4 paycheck' });
      if (transferStatus === 'untracked') {
        expect(
          within(sheet).getByText(/never recorded whether this money was moved/i),
        ).toBeInTheDocument();
        for (const radio of within(sheet).getAllByRole('radio')) expect(radio).not.toBeChecked();
      } else {
        expect(within(sheet).getByRole('radio', { name: label })).toBeChecked();
      }
      expect(onSave).not.toHaveBeenCalled();
      await userEvent.click(within(sheet).getByRole('button', { name: 'Save' }));
      expect(onSave).toHaveBeenCalledWith({
        source: 'paycheck',
        sourceId: 'p1',
        cents: 20000,
        transferStatus,
      });
    },
  );

  it.each([
    ['Transferred', 'transferred'],
    ['No transfer needed', 'notNeeded'],
  ] as const)('explicitly records %s', async (label, transferStatus) => {
    const onSave = vi.fn();
    render(<MiniBudgetFunding {...props({ onSave })} />);
    await userEvent.click(screen.getByRole('button', { name: /Dec 4 paycheck/ }));
    await userEvent.click(screen.getByRole('radio', { name: label }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ transferStatus }));
  });

  it.each([
    ['transferred', 25000],
    ['transferred', 15000],
    ['notNeeded', 25000],
    ['notNeeded', 15000],
  ] as const)(
    'requires a fresh choice when revising a %s amount to %i',
    async (transferStatus, cents) => {
      const onSave = vi.fn();
      render(
        <MiniBudgetFunding
          {...props({
            rows: [{ ...paycheckRow, transferStatus }],
            onSave,
          })}
        />,
      );
      await userEvent.click(screen.getByRole('button', { name: /Dec 4 paycheck/ }));
      const amount = screen.getByRole('textbox', { name: 'Amount' });
      await userEvent.clear(amount);
      await userEvent.type(amount, String(cents));
      expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
      expect(
        screen.getByText(/choose the transfer status for the revised total/i),
      ).toBeInTheDocument();
      await userEvent.click(screen.getByRole('radio', { name: 'Planned — not transferred yet' }));
      if (transferStatus === 'transferred') {
        expect(screen.getByText(/previously marked transferred/i)).toHaveTextContent('$200.00');
      }
      await userEvent.click(screen.getByRole('button', { name: 'Save' }));
      expect(onSave).toHaveBeenCalledWith({
        source: 'paycheck',
        sourceId: 'p1',
        cents,
        transferStatus: 'planned',
      });
    },
  );

  it('explains earlier recorded movement when a planned revision is reopened', () => {
    render(
      <MiniBudgetFunding
        {...props({
          rows: [
            { ...paycheckRow, cents: 25000, transferStatus: 'planned', transferredCents: 20000 },
          ],
          initialEditingId: 'f1',
        })}
      />,
    );
    expect(screen.getByText(/previously marked transferred/i)).toHaveTextContent('$200.00');
    expect(screen.getByText(/does not undo that recorded movement/i)).toBeInTheDocument();
  });

  it('waits for a successful save before closing and prevents duplicate changes', async () => {
    let finishSave = () => {};
    const onSave = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          finishSave = resolve;
        }),
    );
    render(<MiniBudgetFunding {...props({ initialEditingId: 'f1', onSave })} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Transferred' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('dialog', { name: 'Dec 4 paycheck' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Remove' })).toBeDisabled();
    expect(onSave).toHaveBeenCalledTimes(1);
    finishSave();
    await vi.waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('opens only the exact requested row without saving, including after rows load', async () => {
    const onSave = vi.fn();
    const { rerender } = render(
      <MiniBudgetFunding {...props({ rows: [], initialEditingId: 'f1', onSave })} />,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<MiniBudgetFunding {...props({ initialEditingId: 'f1', onSave })} />);
    expect(screen.getByRole('dialog', { name: 'Dec 4 paycheck' })).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<MiniBudgetFunding {...props({ initialEditingId: 'f1', onSave })} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<MiniBudgetFunding {...props({ initialEditingId: 'missing', onSave })} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    rerender(<MiniBudgetFunding {...props({ initialEditingId: 'f2', onSave })} />);
    expect(screen.getByRole('dialog', { name: 'From Christmas fund' })).toBeInTheDocument();
    expect(onSave).not.toHaveBeenCalled();
  });

  it('keeps the editor and draft visible after a failed save, and allows retry', async () => {
    const onSave = vi
      .fn()
      .mockRejectedValueOnce(new Error('Could not save. Try again.'))
      .mockResolvedValue(undefined);
    render(<MiniBudgetFunding {...props({ initialEditingId: 'f1', onSave })} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Transferred' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not save. Try again.');
    expect(screen.getByRole('dialog', { name: 'Dec 4 paycheck' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Transferred' })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onSave).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('keeps removal failures visible without closing the editor', async () => {
    render(
      <MiniBudgetFunding
        {...props({
          initialEditingId: 'f1',
          onRemove: vi.fn().mockRejectedValue(new Error('Could not remove.')),
        })}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not remove.');
    expect(screen.getByRole('dialog', { name: 'Dec 4 paycheck' })).toBeInTheDocument();
  });

  it('shows a useful error when a save rejects without a message', async () => {
    render(
      <MiniBudgetFunding
        {...props({ initialEditingId: 'f1', onSave: vi.fn().mockRejectedValue(new Error()) })}
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not save your changes. Try again.',
    );
    expect(screen.getByRole('dialog', { name: 'Dec 4 paycheck' })).toBeInTheDocument();
  });
});
