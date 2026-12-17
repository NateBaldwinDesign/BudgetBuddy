import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, fn, userEvent, within } from 'storybook/test';
import { PurchaseForm } from './PurchaseForm';

const allowances = ['Groceries', 'Gas', 'Household needs', 'Entertainment', 'Health', 'Misc'].map(
  (name) => ({ id: name.toLowerCase(), name }),
);

const meta = {
  title: 'Patterns/PurchaseForm',
  component: PurchaseForm,
  args: {
    allowances,
    merchants: ['Maverik', 'Costco', 'Walmart', 'Smith’s', 'Target'],
    today: '2026-12-20',
    onSubmit: fn(),
    onCancel: fn(),
  },
} satisfies Meta<typeof PurchaseForm>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Type 3 letters in "Where" (like "mav") to see merchants used before. */
export const Empty: Story = {};
export const Editing: Story = {
  args: {
    initialValues: {
      amountCents: 4250,
      allowanceId: 'groceries',
      date: '2026-12-19',
      merchant: 'Costco',
      note: 'Party snacks',
    },
    onDelete: fn(),
  },
};
export const EditingUnassigned: Story = {
  args: {
    initialValues: {
      amountCents: 2500,
      allowanceId: null,
      date: '2026-12-19',
      merchant: 'City lot',
      note: '',
    },
    onDelete: fn(),
  },
};
export const SaveProblem: Story = {
  args: { errorMessage: 'Pick a date inside one of your pay periods.' },
};

const christmas = {
  id: 'xmas',
  name: 'Christmas',
  startDate: '2026-11-15',
  endDate: '2026-12-24',
  lines: [
    { id: 'ava-mom', label: 'Kids · Ava → Mom' },
    { id: 'ava-dad', label: 'Kids · Ava → Dad' },
  ],
};
/** A mini budget open on this date shows up; picking it asks what the purchase is for. */
export const WithMiniBudget: Story = {
  args: { miniBudgets: [christmas] },
};
export const EditingMiniBudgetPurchase: Story = {
  args: {
    miniBudgets: [christmas],
    initialValues: {
      amountCents: 1800,
      allowanceId: 'xmas',
      miniBudgetLineId: 'ava-dad',
      date: '2026-12-19',
      merchant: 'Target',
      note: '',
    },
    onDelete: fn(),
  },
};
/** One purchase split across an allowance and a mini budget line; the last part gets what's left. */
export const SplitPurchase: Story = {
  args: {
    miniBudgets: [christmas],
    initialValues: {
      amountCents: 10000,
      allowanceId: null,
      date: '2026-12-19',
      merchant: 'Target',
      note: '',
      splitParts: [
        { amountCents: 6000, allowanceId: 'groceries' },
        { amountCents: 3000, allowanceId: 'xmas', miniBudgetLineId: 'ava-dad' },
        { amountCents: 1000, allowanceId: null },
      ],
    },
    onDelete: fn(),
  },
};

const christmasShopping = {
  ...christmas,
  name: 'Christmas shopping',
  lines: [
    { id: 'miralee-azalea', label: 'Miralee budget - For Azalea' },
    { id: 'miralee-mom', label: 'Miralee budget - For Mom' },
    { id: 'nate-azalea', label: 'Nate budget - For Azalea and the extended family' },
  ],
};

export const SplitMiniBudget: Story = {
  args: {
    miniBudgets: [christmasShopping],
    initialValues: {
      amountCents: 37589,
      splitParts: [
        { amountCents: 3000, allowanceId: 'xmas', miniBudgetLineId: 'miralee-azalea' },
        { amountCents: 2800, allowanceId: 'xmas', miniBudgetLineId: 'miralee-mom' },
        { amountCents: 1889, allowanceId: 'xmas', miniBudgetLineId: null },
        { amountCents: 29900, allowanceId: 'xmas', miniBudgetLineId: 'nate-azalea' },
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const parts = canvas.getAllByRole('region', { name: /^Part \d+$/ });
    for (const part of parts.slice(0, -1)) {
      const picker = within(part).getByRole('button', { name: /Line item/ });
      const amount = within(part).getByRole('textbox', { name: 'Amount' });
      const pickerBounds = picker.getBoundingClientRect();
      const amountBounds = amount.getBoundingClientRect();
      await expect(
        pickerBounds.right <= amountBounds.left || pickerBounds.bottom <= amountBounds.top,
      ).toBe(true);
    }
    const root = canvasElement.ownerDocument.documentElement;
    await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
  },
};

export const SplitMiniBudgetNarrow: Story = {
  ...SplitMiniBudget,
  render: (args) => (
    <div style={{ maxInlineSize: 'calc(var(--space-64) * 5)' }}>
      <PurchaseForm {...args} />
    </div>
  ),
};

export const SplitMultipleMiniBudgets: Story = {
  args: {
    miniBudgets: [
      christmasShopping,
      {
        ...christmasShopping,
        id: 'birthday',
        name: 'Birthday gifts for family and friends',
      },
    ],
    initialValues: {
      amountCents: 1000000,
      splitParts: [
        { amountCents: 500000, allowanceId: 'xmas', miniBudgetLineId: 'miralee-azalea' },
        { amountCents: 1500, allowanceId: 'groceries' },
        { amountCents: 2000, allowanceId: 'birthday', miniBudgetLineId: 'miralee-azalea' },
        { amountCents: 496500, allowanceId: 'xmas', miniBudgetLineId: null },
      ],
    },
  },
};

export const TransferToSavings: Story = {
  args: {
    savingsGoals: [
      { id: 'trip', name: 'Trip' },
      { id: 'rainy', name: 'Rainy day' },
    ],
    onTransferSubmit: fn(),
    initialValues: { amountCents: 5000 },
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('radio', { name: 'Transfer to savings' }),
    );
  },
};

export const NoSavingsGoals: Story = {
  ...TransferToSavings,
  args: { ...TransferToSavings.args, savingsGoals: [] },
};

export const LoadingSavingsGoals: Story = {
  ...NoSavingsGoals,
  args: { ...NoSavingsGoals.args, savingsGoalsStatus: 'loading' },
};

export const SavingsGoalsError: Story = {
  ...NoSavingsGoals,
  args: {
    ...NoSavingsGoals.args,
    savingsGoalsStatus: 'error',
    onRetrySavingsGoals: fn(),
  },
};

export const TransferSaveError: Story = {
  ...TransferToSavings,
  args: {
    ...TransferToSavings.args,
    errorMessage: 'Could not save this transfer. Your device is out of storage.',
  },
};

export const SavingTransfer: Story = {
  ...TransferToSavings,
  render: function SavingTransfer(args) {
    const [isSaving, setIsSaving] = useState(false);
    return (
      <PurchaseForm {...args} isSaving={isSaving} onTransferSubmit={() => setIsSaving(true)} />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('radio', { name: 'Transfer to savings' }));
    await userEvent.click(canvas.getByRole('button', { name: /Savings goal/ }));
    await userEvent.click(within(document.body).getByRole('option', { name: 'Trip' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Save transfer' }));
  },
};
