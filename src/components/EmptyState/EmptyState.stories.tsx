import type { Meta, StoryObj } from '@storybook/react-vite';
import { Receipt } from 'lucide-react';
import { Button } from '../Button';
import { EmptyState } from './EmptyState';

const meta = {
  title: 'Components/EmptyState',
  component: EmptyState,
  args: { title: 'No bills yet' },
} satisfies Meta<typeof EmptyState>;
export default meta;
type Story = StoryObj<typeof meta>;

export const TitleOnly: Story = {};
export const WithMessage: Story = {
  args: { message: 'Add a bill once and Budget Buddy fills in every pay period.' },
};
export const WithAction: Story = {
  args: {
    icon: <Receipt size={32} />,
    message: 'Add a bill once and Budget Buddy fills in every pay period.',
    action: <Button variant="primary">Add a bill</Button>,
  },
};
