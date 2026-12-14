import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProportionBar } from './ProportionBar';

const meta = {
  title: 'Components/ProportionBar',
  component: ProportionBar,
  args: {
    label: 'How the money is planned',
    totalCents: 100000,
    segments: [
      { id: 'kids', label: 'Kids’ shopping', cents: 24000 },
      { id: 'parents', label: 'Parents to kids', cents: 60000 },
      { id: 'each-other', label: 'Mom and Dad', cents: 10000 },
    ],
  },
} satisfies Meta<typeof ProportionBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const SomeLeft: Story = {};
export const FullyPlanned: Story = { args: { totalCents: 94000 } };
export const Over: Story = { args: { totalCents: 80000 } };
export const NoMoneyYet: Story = {
  args: { totalCents: 0, segments: [{ id: 'kids', label: 'Kids’ shopping', cents: 0 }] },
};
