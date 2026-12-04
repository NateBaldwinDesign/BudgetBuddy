import type { Meta, StoryObj } from '@storybook/react-vite';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { AppNav } from './AppNav';

const meta = { title: 'Components/AppNav', component: AppNav } satisfies Meta<typeof AppNav>;
export default meta;
type Story = StoryObj<typeof meta>;

function renderAt(path: string, width: string) {
  const { hook } = memoryLocation({ path });
  return (
    <Router hook={hook}>
      <div style={{ inlineSize: width }}>
        <AppNav />
      </div>
    </Router>
  );
}

export const BottomBarOnPaycheck: Story = { render: () => renderAt('/paycheck', '24rem') };
export const BottomBarOnAllowances: Story = { render: () => renderAt('/allowances', '24rem') };
export const Sidebar: Story = { render: () => renderAt('/paycheck', '14rem') };
