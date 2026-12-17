import type { Meta, StoryObj } from '@storybook/react-vite';
import { MiniBudgetOverview } from './MiniBudgetOverview';

const meta = {
  title: 'Components/MiniBudgetOverview',
  component: MiniBudgetOverview,
  args: {
    summary: {
      totalCents: 100_000,
      plannedCents: 90_000,
      spentCents: 32_500,
      leftToPlanCents: 10_000,
      leftToSpendCents: 67_500,
      notPlannedYetSpentCents: 0,
      groups: [
        {
          id: 'kids',
          name: 'Kids',
          plannedCents: 60_000,
          spentCents: 30_000,
          lines: [
            { id: 'ava', name: 'Ava', plannedCents: 20_000, spentCents: 12_000 },
            { id: 'ben', name: 'Ben', plannedCents: 20_000, spentCents: 18_000 },
            { id: 'cal', name: 'Cal', plannedCents: 20_000, spentCents: 0 },
          ],
        },
        {
          id: 'parents',
          name: 'Mom and Dad',
          plannedCents: 30_000,
          spentCents: 2_500,
          lines: [
            { id: 'mom', name: 'Dad → Mom', plannedCents: 15_000, spentCents: 2_500 },
            { id: 'dad', name: 'Mom → Dad', plannedCents: 15_000, spentCents: 0 },
          ],
        },
      ],
    },
  },
} satisfies Meta<typeof MiniBudgetOverview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const OnTrack: Story = {};
export const OverBudget: Story = {
  args: {
    summary: {
      ...meta.args.summary,
      spentCents: 112_000,
      leftToSpendCents: -12_000,
      notPlannedYetSpentCents: 4_000,
      groups: [
        {
          id: 'kids',
          name: 'Kids',
          plannedCents: 20_000,
          spentCents: 108_000,
          lines: [{ id: 'ava', name: 'Ava', plannedCents: 20_000, spentCents: 108_000 }],
        },
      ],
    },
  },
};
export const NothingPlanned: Story = {
  args: { summary: { ...meta.args.summary, plannedCents: 0, spentCents: 0, groups: [] } },
};
export const Unfunded: Story = { args: { availableCents: 0, futureReservedCents: 0 } };
export const CarriedReserve: Story = { args: { availableCents: 18000 } };
export const FutureReservation: Story = { args: { availableCents: 0, futureReservedCents: 28000 } };
export const UnsetTarget: Story = {
  args: {
    summary: {
      ...meta.args.summary,
      targetCents: null,
      leftToPlanCents: null,
      leftToSpendCents: null,
    },
  },
};
export const NeedsSourceChoice: Story = {
  args: { issues: ['Existing cash needs its availability date confirmed.'] },
};
