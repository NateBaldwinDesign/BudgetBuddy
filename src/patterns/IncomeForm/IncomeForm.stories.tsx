import type { Meta, StoryObj } from '@storybook/react-vite';
import { IncomeForm } from './IncomeForm';

const meta = {
  title: 'Patterns/IncomeForm',
  component: IncomeForm,
  args: { mode: 'recurring', today: '2026-12-04', onSubmit: () => undefined },
} satisfies Meta<typeof IncomeForm>;
export default meta;
type Story = StoryObj<typeof meta>;

export const NewRecurring: Story = {};
export const EditRecurring: Story = {
  args: {
    submitLabel: 'Save changes',
    initialValues: {
      name: 'Nate’s paycheck',
      source: 'paycheck',
      amountCents: 320000,
      schedule: { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' },
    },
    onCancel: () => undefined,
    onDelete: () => undefined,
  },
};
export const OneOff: Story = { args: { mode: 'oneOff', submitLabel: 'Add income' } };
