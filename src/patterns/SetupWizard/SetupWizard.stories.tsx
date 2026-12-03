import type { Meta, StoryObj } from '@storybook/react-vite';
import { SetupWizard } from './SetupWizard';

const meta = {
  title: 'Patterns/SetupWizard',
  component: SetupWizard,
  args: {
    onSignIn: () => Promise.resolve(),
    onStartNew: () => Promise.resolve(),
    onOpenShared: () => Promise.resolve(true),
    defaultPayday: '2026-12-04',
  },
} satisfies Meta<typeof SetupWizard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Welcome: Story = {};
export const ChooseBudget: Story = { args: { initialStep: 'choose' } };
export const Paycheck: Story = { args: { initialStep: 'paycheck' } };
export const SignInFailed: Story = {
  args: { onSignIn: () => Promise.reject(new Error('Google sign-in was not completed.')) },
};
