import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatCard } from './StatCard';

const meta = {
  title: 'Components/StatCard',
  component: StatCard,
  args: { label: 'Where our money is', value: '$2,800.25' },
} satisfies Meta<typeof StatCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Basic: Story = {};
export const WithDetail: Story = { args: { detail: 'Checking, Savings, and Venmo' } };
