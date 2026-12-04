import { useState } from 'react';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Tabs } from './Tabs';

const items = [
  { id: 'bills', label: 'Bills', content: <p>Money in and bills for this paycheck.</p> },
  { id: 'spending', label: 'Spending', content: <p>Everyday spending and purchases.</p> },
];

const meta = {
  title: 'Components/Tabs',
  component: Tabs,
  args: { label: 'Paycheck views', items, selectedId: 'bills', onChange: () => undefined },
  render: function Render(args) {
    const [selectedId, setSelectedId] = useState(args.selectedId);
    return <Tabs {...args} selectedId={selectedId} onChange={setSelectedId} />;
  },
} satisfies Meta<typeof Tabs>;
export default meta;
type Story = StoryObj<typeof meta>;

export const FirstSelected: Story = {};
export const SecondSelected: Story = { args: { selectedId: 'spending' } };
