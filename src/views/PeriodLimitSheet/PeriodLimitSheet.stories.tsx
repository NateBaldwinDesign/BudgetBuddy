import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import type { SpendingLimit } from '../../data/schemas';
import { useSpendingLimitsStore } from '../../data/stores/entityStores';
import { PeriodLimitSheet } from './PeriodLimitSheet';

const PERIOD = 'pay-2026-12-18';
const limit = (periodId: string | null, amountCents: number): SpendingLimit => ({
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'story',
  deleted: false,
  id: `limit_food_${periodId ?? 'all'}`,
  allowanceId: 'food',
  periodId,
  amountCents,
});
const setLimits = (...limits: SpendingLimit[]) =>
  useSpendingLimitsStore.setState({ byId: Object.fromEntries(limits.map((row) => [row.id, row])) });

const storyMeta = {
  title: 'Views/PeriodLimitSheet',
  component: PeriodLimitSheet,
  args: {
    allowance: { id: 'food', name: 'Groceries' },
    periodId: PERIOD,
    periodLabel: 'Dec 18',
    onClose: fn(),
  },
} satisfies Meta<typeof PeriodLimitSheet>;
export default storyMeta;
type Story = StoryObj<typeof storyMeta>;

export const UsesUsualAmount: Story = { beforeEach: () => setLimits(limit(null, 40000)) };
export const ThisPaycheckOnly: Story = {
  beforeEach: () => setLimits(limit(null, 40000), limit(PERIOD, 30000)),
};
export const NoUsualAmount: Story = { beforeEach: () => setLimits() };
