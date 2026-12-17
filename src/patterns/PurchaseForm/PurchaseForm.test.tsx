import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PurchaseForm } from './PurchaseForm';

const allowances = [
  { id: 'food', name: 'Groceries' },
  { id: 'gas', name: 'Gas' },
];
const miniBudgets = [
  {
    id: 'xmas',
    name: 'Christmas',
    startDate: '2026-11-15',
    endDate: '2026-12-24',
    lines: [
      { id: 'ava-mom', label: 'Kids · Ava → Mom' },
      { id: 'ava-dad', label: 'Kids · Ava → Dad' },
    ],
  },
];

describe('PurchaseForm', () => {
  it('can start as a transfer to savings', () => {
    render(
      <PurchaseForm
        allowances={allowances}
        savingsGoals={[{ id: 'trip', name: 'Trip' }]}
        today="2026-12-20"
        initialEntryKind="savings"
        onSubmit={vi.fn()}
        onTransferSubmit={vi.fn()}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Transfer to savings' })).toBeChecked();
    expect(screen.getByRole('button', { name: 'Save transfer' })).toBeInTheDocument();
  });

  it('saves a savings transfer without an allowance, merchant, or purchase parts', async () => {
    const onSubmit = vi.fn();
    const onTransferSubmit = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        savingsGoals={[{ id: 'trip', name: 'Trip' }]}
        today="2026-12-20"
        initialValues={{ amountCents: 2500, date: '2026-12-19', merchant: 'Bank' }}
        onSubmit={onSubmit}
        onTransferSubmit={onTransferSubmit}
      />,
    );
    await userEvent.click(screen.getByRole('radio', { name: 'Transfer to savings' }));
    expect(screen.queryByRole('radiogroup', { name: 'Allowance' })).not.toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: 'Where (optional)' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Split this purchase' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Savings goal/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Trip' }));
    await userEvent.type(screen.getByLabelText('Note (optional)'), ' Extra savings ');
    await userEvent.click(screen.getByRole('button', { name: 'Save transfer' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(onTransferSubmit).toHaveBeenCalledWith({
      goalId: 'trip',
      amountCents: 2500,
      date: '2026-12-19',
      note: 'Extra savings',
      isTransferred: false,
    });
  });

  it('requires a savings goal and a positive amount', async () => {
    const onTransferSubmit = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        savingsGoals={[{ id: 'trip', name: 'Trip' }]}
        today="2026-12-20"
        onSubmit={vi.fn()}
        onTransferSubmit={onTransferSubmit}
      />,
    );
    await userEvent.click(screen.getByRole('radio', { name: 'Transfer to savings' }));
    await userEvent.type(screen.getByLabelText('Amount'), '0');
    await userEvent.click(screen.getByRole('button', { name: 'Save transfer' }));
    expect(onTransferSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Enter an amount greater than zero')).toBeInTheDocument();
    expect(screen.getByText('Pick a savings goal')).toBeInTheDocument();
  });

  it('preserves purchase choices when switching to savings and back', async () => {
    const onSubmit = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        savingsGoals={[{ id: 'trip', name: 'Trip' }]}
        today="2026-12-20"
        onSubmit={onSubmit}
        onTransferSubmit={vi.fn()}
      />,
    );
    await userEvent.type(screen.getByLabelText('Amount'), '2500');
    await userEvent.click(screen.getByRole('radio', { name: 'Gas' }));
    await userEvent.type(screen.getByRole('combobox', { name: 'Where (optional)' }), 'Costco');
    await userEvent.click(screen.getByRole('radio', { name: 'Transfer to savings' }));
    await userEvent.click(screen.getByRole('radio', { name: 'Purchase' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ amountCents: 2500, allowanceId: 'gas', merchant: 'Costco' }),
    );
  });

  it.each([
    ['ready', 'Add a savings goal on the Savings page first.'],
    ['loading', 'Loading savings goals…'],
    ['error', 'Savings goals could not load. Try again.'],
  ] as const)('handles savings goals that are %s', async (savingsGoalsStatus, message) => {
    const onRetrySavingsGoals = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        savingsGoals={[]}
        savingsGoalsStatus={savingsGoalsStatus}
        onRetrySavingsGoals={onRetrySavingsGoals}
        today="2026-12-20"
        onSubmit={vi.fn()}
        onTransferSubmit={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByRole('radio', { name: 'Transfer to savings' }));
    expect(screen.getByText(message)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save transfer' })).toBeDisabled();
    if (savingsGoalsStatus === 'error') {
      await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
      expect(onRetrySavingsGoals).toHaveBeenCalled();
    }
  });

  it('logs a purchase dated today by default', async () => {
    const onSubmit = vi.fn();
    render(<PurchaseForm allowances={allowances} today="2026-12-20" onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Amount'), '42.50');
    await userEvent.click(screen.getByRole('radio', { name: 'Gas' }));
    await userEvent.type(screen.getByLabelText('Note (optional)'), ' Costco ');
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenCalledWith({
      amountCents: 4250,
      allowanceId: 'gas',
      date: '2026-12-20',
      merchant: '',
      note: 'Costco',
    });
  });

  it('suggests merchants used before after 3 letters, and takes new ones', async () => {
    const onSubmit = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        merchants={['Maverik', 'Costco']}
        today="2026-12-20"
        onSubmit={onSubmit}
      />,
    );
    await userEvent.type(screen.getByLabelText('Amount'), '30');
    await userEvent.click(screen.getByRole('radio', { name: 'Gas' }));
    const merchant = screen.getByRole('combobox', { name: 'Where (optional)' });
    await userEvent.type(merchant, 'Ma');
    expect(screen.queryByRole('option')).not.toBeInTheDocument();
    await userEvent.type(merchant, 'v');
    await userEvent.click(screen.getByRole('option', { name: 'Maverik' }));
    expect(merchant).toHaveValue('Maverik');
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ merchant: 'Maverik' }));

    await userEvent.clear(merchant);
    await userEvent.type(merchant, ' Sinclair ');
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenLastCalledWith(expect.objectContaining({ merchant: 'Sinclair' }));
  });

  it('asks for an amount and allowance before saving', async () => {
    const onSubmit = vi.fn();
    render(<PurchaseForm allowances={allowances} today="2026-12-20" onSubmit={onSubmit} />);
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Enter an amount')).toBeInTheDocument();
    expect(screen.getByText('Pick an allowance')).toBeInTheDocument();
  });

  it('fills in a purchase being edited and offers delete', async () => {
    const onDelete = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        today="2026-12-20"
        initialValues={{
          amountCents: 900,
          allowanceId: 'food',
          date: '2026-12-19',
          merchant: 'Smith’s',
          note: 'Milk',
        }}
        onSubmit={vi.fn()}
        onDelete={onDelete}
      />,
    );
    expect(screen.getByLabelText('Amount')).toHaveValue('9.00');
    expect(screen.getByRole('combobox', { name: 'Where (optional)' })).toHaveValue('Smith’s');
    expect(screen.getByRole('radio', { name: 'Groceries' })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalled();
  });

  it('shows a problem from saving', () => {
    render(
      <PurchaseForm
        allowances={allowances}
        today="2026-12-20"
        errorMessage="Pick a date inside one of your pay periods."
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Pick a date inside');
  });

  it('logs a purchase with no allowance as unassigned', async () => {
    const onSubmit = vi.fn();
    render(<PurchaseForm allowances={allowances} today="2026-12-20" onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Amount'), '12');
    await userEvent.click(screen.getByRole('radio', { name: 'Unassigned' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ allowanceId: null }));
  });

  it('can assign an unassigned purchase to an allowance later', async () => {
    const onSubmit = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        today="2026-12-20"
        initialValues={{
          amountCents: 900,
          allowanceId: null,
          date: '2026-12-19',
          merchant: '',
          note: '',
        }}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Unassigned' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Gas' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ allowanceId: 'gas' }));
  });

  it('offers a mini budget only during its dates, then asks which line it’s for', async () => {
    const onSubmit = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        miniBudgets={miniBudgets}
        today="2026-12-20"
        onSubmit={onSubmit}
      />,
    );
    expect(screen.queryByRole('button', { name: /What’s it for/ })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Amount'), '25');
    await userEvent.click(screen.getByRole('radio', { name: 'Christmas' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Pick what it’s for')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /What’s it for/ }));
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Kids · Ava → Mom',
      'Kids · Ava → Dad',
      'Not planned yet',
    ]);
    await userEvent.click(screen.getByRole('option', { name: 'Kids · Ava → Dad' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenLastCalledWith(
      expect.objectContaining({ allowanceId: 'xmas', miniBudgetLineId: 'ava-dad' }),
    );
  });

  it('splits one purchase across allowances and mini budget lines; the last part gets what’s left', async () => {
    const onSubmit = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        miniBudgets={miniBudgets}
        today="2026-12-20"
        onSubmit={onSubmit}
      />,
    );
    await userEvent.type(screen.getByLabelText('Amount'), '100.00');
    await userEvent.click(screen.getByRole('button', { name: 'Split this purchase' }));
    expect(screen.queryByRole('radio', { name: 'Groceries' })).not.toBeInTheDocument();
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Part 1' })).getByRole('button', {
        name: /Line item/,
      }),
    );
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Groceries',
      'Gas',
      'Kids · Ava → Mom',
      'Kids · Ava → Dad',
      'Not planned yet',
      'Unassigned',
    ]);
    expect(screen.getByRole('group', { name: 'Allowances' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Christmas' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('option', { name: 'Groceries' }));
    await userEvent.type(
      within(screen.getByRole('region', { name: 'Part 1' })).getByLabelText('Amount'),
      '60.00',
    );
    await userEvent.click(
      within(screen.getByRole('region', { name: 'Part 2' })).getByRole('button', {
        name: /Line item/,
      }),
    );
    await userEvent.click(screen.getByRole('option', { name: 'Kids · Ava → Dad' }));
    expect(
      within(screen.getByRole('region', { name: 'Part 2' })).getByText('$40.00'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenCalledWith({
      amountCents: 10000,
      allowanceId: null,
      date: '2026-12-20',
      merchant: '',
      note: '',
      splitParts: [
        { amountCents: 6000, allowanceId: 'food' },
        { amountCents: 4000, allowanceId: 'xmas', miniBudgetLineId: 'ava-dad' },
      ],
    });
  });

  it('shares mini-budget headings for adjacent parts without reordering parts or changing the remainder', async () => {
    const onSubmit = vi.fn();
    const splitParts = [
      { amountCents: 2000, allowanceId: 'xmas', miniBudgetLineId: 'ava-mom' },
      { amountCents: 1000, allowanceId: 'xmas', miniBudgetLineId: 'ava-dad' },
      { amountCents: 3000, allowanceId: 'food' },
      { amountCents: 4000, allowanceId: 'xmas', miniBudgetLineId: null },
    ];
    render(
      <PurchaseForm
        allowances={allowances}
        miniBudgets={miniBudgets}
        today="2026-12-20"
        initialValues={{ amountCents: 10000, splitParts }}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getAllByRole('heading', { name: 'Christmas' })).toHaveLength(2);
    expect(
      within(screen.getByRole('region', { name: 'Part 1' })).getByRole('button', {
        name: /Line item/,
      }),
    ).toHaveTextContent('Kids · Ava → Mom');
    expect(
      within(screen.getByRole('region', { name: 'Part 4' })).getByText('$40.00'),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ splitParts }));
    await userEvent.click(screen.getByRole('button', { name: 'Remove part 3' }));
    expect(screen.getAllByRole('heading', { name: 'Christmas' })).toHaveLength(1);
    expect(
      within(screen.getByRole('region', { name: 'Part 3' })).getByText('$70.00'),
    ).toBeInTheDocument();
  });

  it('keeps identically named lines in different mini budgets distinct and retains an already-picked closed budget', async () => {
    const onSubmit = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        miniBudgets={[
          ...miniBudgets,
          {
            id: 'birthday',
            name: 'Birthday',
            startDate: null,
            endDate: null,
            lines: [{ id: 'birthday-mom', label: 'Kids · Ava → Mom' }],
          },
        ]}
        today="2027-01-10"
        initialValues={{
          amountCents: 10000,
          splitParts: [
            { amountCents: 2000, allowanceId: 'xmas', miniBudgetLineId: null },
            { amountCents: 8000, allowanceId: null },
          ],
        }}
        onSubmit={onSubmit}
      />,
    );
    const part = within(screen.getByRole('region', { name: 'Part 2' }));
    await userEvent.click(part.getByRole('button', { name: /Line item/ }));
    expect(screen.getByRole('group', { name: 'Christmas' })).toBeInTheDocument();
    await userEvent.click(
      within(screen.getByRole('group', { name: 'Birthday' })).getByRole('option', {
        name: 'Kids · Ava → Mom',
      }),
    );
    expect(screen.getByRole('heading', { name: 'Birthday' })).toBeInTheDocument();
    await waitFor(() => expect(part.getByRole('button', { name: /Line item/ })).toHaveFocus());
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        splitParts: [
          { amountCents: 2000, allowanceId: 'xmas', miniBudgetLineId: null },
          { amountCents: 8000, allowanceId: 'birthday', miniBudgetLineId: 'birthday-mom' },
        ],
      }),
    );
  });

  it('asks what each part is for, refuses parts over the total, and can stop splitting', async () => {
    const onSubmit = vi.fn();
    render(<PurchaseForm allowances={allowances} today="2026-12-20" onSubmit={onSubmit} />);
    await userEvent.type(screen.getByLabelText('Amount'), '50.00');
    await userEvent.click(screen.getByRole('button', { name: 'Split this purchase' }));
    await userEvent.click(screen.getByRole('button', { name: 'Add a part' }));
    await userEvent.type(
      within(screen.getByRole('region', { name: 'Part 1' })).getByLabelText('Amount'),
      '30.00',
    );
    await userEvent.type(
      within(screen.getByRole('region', { name: 'Part 2' })).getByLabelText('Amount'),
      '30.00',
    );
    expect(screen.getByText('The parts add up to more than $50.00.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getAllByText('Pick what it’s for')).toHaveLength(3);

    await userEvent.click(screen.getByRole('button', { name: 'Remove part 2' }));
    expect(
      within(screen.getByRole('region', { name: 'Part 2' })).getByText('$20.00'),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Don’t split' }));
    expect(screen.getByRole('radio', { name: 'Groceries' })).toBeInTheDocument();
  });

  it('saves “Not planned yet” as no line, and hides the line picker for other allowances', async () => {
    const onSubmit = vi.fn();
    render(
      <PurchaseForm
        allowances={allowances}
        miniBudgets={miniBudgets}
        today="2026-12-20"
        onSubmit={onSubmit}
      />,
    );
    await userEvent.type(screen.getByLabelText('Amount'), '25');
    await userEvent.click(screen.getByRole('radio', { name: 'Christmas' }));
    await userEvent.click(screen.getByRole('button', { name: /What’s it for/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Not planned yet' }));
    await userEvent.click(screen.getByRole('button', { name: 'Save purchase' }));
    expect(onSubmit).toHaveBeenLastCalledWith(
      expect.objectContaining({ allowanceId: 'xmas', miniBudgetLineId: null }),
    );

    await userEvent.click(screen.getByRole('radio', { name: 'Gas' }));
    expect(screen.queryByRole('button', { name: /What’s it for/ })).not.toBeInTheDocument();
  });

  it('fills in the line when editing a mini budget purchase, even after its dates', () => {
    render(
      <PurchaseForm
        allowances={allowances}
        miniBudgets={miniBudgets}
        today="2027-01-10"
        initialValues={{
          amountCents: 2500,
          allowanceId: 'xmas',
          miniBudgetLineId: 'ava-mom',
          date: '2026-12-20',
          merchant: '',
          note: '',
        }}
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.getByRole('radio', { name: 'Christmas' })).toBeChecked();
    expect(screen.getByRole('button', { name: /What’s it for/ })).toHaveTextContent(
      'Kids · Ava → Mom',
    );
  });

  it('leaves mini budgets out when the date is outside their window', () => {
    render(
      <PurchaseForm
        allowances={allowances}
        miniBudgets={miniBudgets}
        today="2027-01-10"
        onSubmit={vi.fn()}
      />,
    );
    expect(screen.queryByRole('radio', { name: 'Christmas' })).not.toBeInTheDocument();
  });
});
