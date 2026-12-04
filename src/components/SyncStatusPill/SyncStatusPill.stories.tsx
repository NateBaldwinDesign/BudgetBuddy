import type { Meta, StoryObj } from '@storybook/react-vite';
import { SyncStatusPill } from './SyncStatusPill';

const meta = {
  title: 'Components/SyncStatusPill',
  component: SyncStatusPill,
  args: { status: 'saved' },
} satisfies Meta<typeof SyncStatusPill>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Saved: Story = {};
export const Saving: Story = { args: { status: 'saving' } };
export const WaitingToSync: Story = { args: { status: 'offline' } };
export const SaveFailed: Story = { args: { status: 'error', onRetry: () => undefined } };
export const NotConnected: Story = { args: { status: 'signIn', onRetry: () => undefined } };
export const NeedsYourChoice: Story = { args: { status: 'conflict' } };
