import type { Meta, StoryObj } from '@storybook/react-vite';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { UpdatePrompt } from '../../components/UpdatePrompt';
import { AppShell } from './AppShell';

const meta = {
  title: 'Patterns/AppShell',
  component: AppShell,
  parameters: { layout: 'fullscreen' },
  args: { syncStatus: 'saved', isOnline: true, children: null },
  render: (args) => {
    const { hook } = memoryLocation({ path: '/' });
    return (
      <Router hook={hook}>
        <AppShell {...args}>
          <h1>This paycheck</h1>
          <p>Your paycheck summary will appear here.</p>
        </AppShell>
      </Router>
    );
  },
} satisfies Meta<typeof AppShell>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Online: Story = {};
export const Offline: Story = { args: { isOnline: false, syncStatus: 'offline' } };
export const SaveFailed: Story = { args: { syncStatus: 'error', onRetrySync: () => undefined } };
export const WithUpdatePrompt: Story = {
  args: {
    notice: <UpdatePrompt isUpdateReady onReload={() => undefined} onDismiss={() => undefined} />,
  },
};
