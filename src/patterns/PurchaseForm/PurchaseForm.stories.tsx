import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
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
