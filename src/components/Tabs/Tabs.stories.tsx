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

/** More tabs than fit on a phone: the tab row scrolls sideways and the page doesn't. */
export const ManyTabsOnPhone: Story = {
  args: {
    items: [
      { id: 'money-in', label: 'Money in', content: <p>Paychecks and other money.</p> },
      { id: 'bills', label: 'Bills', content: <p>Bills due this paycheck.</p> },
      { id: 'allowances', label: 'Allowances', content: <p>Spending limits.</p> },
      { id: 'purchases', label: 'Purchases', content: <p>What we bought.</p> },
    ],
    selectedId: 'money-in',
  },
  decorators: [
    (Story) => (
      <div style={{ inlineSize: '16rem', resize: 'horizontal', overflow: 'auto' }}>
        <Story />
      </div>
    ),
  ],
};
