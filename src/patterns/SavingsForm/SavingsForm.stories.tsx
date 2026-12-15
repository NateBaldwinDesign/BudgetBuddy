import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { SavingsForm } from './SavingsForm';

const meta = {
  title: 'Patterns/SavingsForm',
  component: SavingsForm,
  args: {
    goals: [{ id: 'trip', name: 'Trip' }],
    today: '2026-12-20',
    onSubmit: fn(),
    onCancel: fn(),
    initialValues: { goalId: 'trip', amountCents: 5000 },
  },
} satisfies Meta<typeof SavingsForm>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Planned: Story = {};
export const Transferred: Story = {
  args: {
    initialValues: { goalId: 'trip', amountCents: 5000, isTransferred: true },
    recordedCents: 5000,
  },
};
export const RevisedPlan: Story = {
  args: { initialValues: { goalId: 'trip', amountCents: 7500 }, recordedCents: 5000 },
};
export const Loading: Story = { args: { status: 'loading' } };
export const Empty: Story = { args: { goals: [] } };
export const LoadError: Story = { args: { status: 'error', onRetry: fn() } };
export const SaveError: Story = {
  args: { errorMessage: 'Could not save this entry. Please try again.' },
};
export const Saving: Story = { args: { isSaving: true } };
