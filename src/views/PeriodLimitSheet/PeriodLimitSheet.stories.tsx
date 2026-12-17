import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import type { Allowance, PayPeriod, SpendingLimit } from '../../data/schemas';
import type { FundingMovePreview } from '../../data/stores/allowanceFundingActions';
import { usePayPeriodsStore, useSpendingLimitsStore } from '../../data/stores/entityStores';
import { PeriodLimitSheet, type PeriodLimitSheetProps } from './PeriodLimitSheet';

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
    today: '2026-12-20',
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

const period = (id: string, startDate: string, endDate: string): PayPeriod => ({
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'story',
  deleted: false,
  id,
  startDate,
  endDate,
  leftoverChoice: null,
  leftoverAmountCents: null,
  carryoverCents: null,
  balanceCorrectionCents: null,
  status: 'open',
});
const setPeriods = () =>
  usePayPeriodsStore.setState({
    byId: {
      dec04: period('dec04', '2026-12-04', '2026-12-17'),
      [PERIOD]: period(PERIOD, '2026-12-18', '2026-12-31'),
      jan01: period('jan01', '2027-01-01', '2027-01-14'),
    },
  });
const gasFunding = (() =>
  Promise.resolve([
    {
      allowance: { id: 'food', name: 'Gas' } as Allowance,
      windows: [
        {
          id: 'w-dec',
          allowanceId: 'food',
          month: '2026-12',
          periodId: PERIOD,
          amountCents: 25000,
          startDate: '2026-12-18',
          lots: [],
        },
      ],
      issues: [],
    },
  ])) as unknown as NonNullable<PeriodLimitSheetProps['loadFunding']>;
const gasPreview = ((request: FundingMovePreview['request']) =>
  Promise.resolve({
    id: 'move',
    revision: 'r',
    request,
    proposal: {
      entries: [
        { allowanceId: 'food', sourcePeriodId: PERIOD, movableCents: 25000, protectedCents: 0 },
      ],
      placement: 'first',
    },
    impacts: [
      {
        periodId: PERIOD,
        date: '2026-12-18',
        allowancesBeforeCents: 25000,
        allowancesAfterCents: 0,
        carryoverChangeCents: 0,
        remainingChangeCents: 25000,
      },
      {
        periodId: 'jan01',
        date: '2027-01-01',
        allowancesBeforeCents: 0,
        allowancesAfterCents: 25000,
        carryoverChangeCents: 25000,
        remainingChangeCents: 0,
      },
    ],
    nextDates: {},
  })) as unknown as NonNullable<PeriodLimitSheetProps['reviewMove']>;

/** A 2nd-paycheck monthly allowance: move instead of skip; the ended Dec 4 paycheck is off. */
export const MonthlyCanMove: Story = {
  args: {
    allowance: {
      id: 'food',
      name: 'Gas',
      month: { label: 'Dec 18 – Dec 31', firstPeriodId: PERIOD },
    },
    loadFunding: gasFunding,
    reviewMove: gasPreview,
    applyMove: fn(),
  },
  beforeEach: () => {
    setLimits(limit(null, 25000));
    setPeriods();
  },
};
