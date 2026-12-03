import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { BillForm } from './BillForm';

const meta = {
  title: 'Patterns/BillForm',
  component: BillForm,
  args: {
    categories: [
      { id: 'cat-internet', name: 'Internet' },
      { id: 'cat-tradition', name: 'Tradition' },
    ],
    today: '2026-12-04',
    onSubmit: () => undefined,
  },
} satisfies Meta<typeof BillForm>;
export default meta;
type Story = StoryObj<typeof meta>;

export const New: Story = { args: { submitLabel: 'Add bill' } };
export const Edit: Story = {
  args: {
    submitLabel: 'Save changes',
    initialValues: {
      name: 'Electric',
      amountCents: 14000,
      amountKind: 'estimated',
      categoryId: 'cat-internet',
      schedule: { kind: 'monthlyOnDay', day: 18 },
      autoPay: true,
      graceDays: 10,
    },
    onCancel: () => undefined,
    onDelete: () => undefined,
  },
};
export const WithErrors: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(canvas.getByText('Give this bill a name')).toBeInTheDocument();
  },
};
