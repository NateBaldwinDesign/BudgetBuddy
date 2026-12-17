import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { MiniBudgetGroup } from './MiniBudgetGroup';

const meta = {
  title: 'Patterns/MiniBudgetGroup',
  component: MiniBudgetGroup,
  args: {
    group: {
      id: 'kids',
      name: 'Parents to kids',
      plannedCents: 60000,
      spentCents: 8500,
      lines: [
        { id: 'ava', name: 'Ava', plannedCents: 20000, spentCents: 8500 },
        { id: 'ben', name: 'Ben', plannedCents: 20000, spentCents: 0 },
        { id: 'cleo', name: 'Cleo', plannedCents: 20000, spentCents: 0 },
      ],
    },
    totalCents: 100000,
    splitMode: 'dollars',
    onRename: fn(),
    onRemove: fn(),
    onMakeEven: fn(),
    onSetTotal: fn(),
    onAddLine: fn(),
    onSaveLine: fn(),
    onRemoveLine: fn(),
  },
} satisfies Meta<typeof MiniBudgetGroup>;
export default meta;
type Story = StoryObj<typeof meta>;

export const InDollars: Story = {};
export const InPercent: Story = { args: { splitMode: 'percent' } };
export const UnsetTarget: Story = { args: { totalCents: 0, splitMode: 'percent' } };
export const NoLines: Story = {
  args: { group: { id: 'new', name: 'Mom and Dad', plannedCents: 0, spentCents: 0, lines: [] } },
};
