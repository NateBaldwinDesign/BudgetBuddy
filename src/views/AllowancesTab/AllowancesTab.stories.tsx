import type { Meta, StoryObj } from '@storybook/react-vite';
import type { PayPeriod, Purchase, SpendingLimit } from '../../data/schemas';
import {
  useAllowancesStore,
  useIncomeEntriesStore,
  useMiniBudgetFundingStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { AllowancesTab } from './AllowancesTab';

const meta = { updatedAt: '2026-12-01T00:00:00.000Z', updatedBy: 'story', deleted: false };
const period: PayPeriod = {
  ...meta,
  id: 'pay-2026-12-18',
  startDate: '2026-12-18',
  endDate: '2026-12-31',
  leftoverChoice: null,
  leftoverAmountCents: null,
  carryoverCents: null,
  balanceCorrectionCents: null,
  status: 'open',
};
const limit: SpendingLimit = {
  ...meta,
  id: 'limit_food_all',
  allowanceId: 'food',
  periodId: null,
  amountCents: 40000,
};
const purchase: Purchase = {
  ...meta,
  id: 'a',
  date: '2026-12-19',
  amountCents: 31000,
  allowanceId: 'food',
  periodId: period.id,
  note: 'Costco',
  enteredBy: 'story',
  miniBudgetLineId: null,
  merchant: '',
  splitId: null,
};

const paycheck = (expectedCents: number) => ({
  ...meta,
  id: 'pay',
  sourceId: null,
  source: 'paycheck' as const,
  name: 'Paycheck',
  date: period.startDate,
  periodId: period.id,
  expectedCents,
  actualCents: null,
  isReceived: false,
  notes: '',
});

const setUp = (withData: boolean, incomeCents = 200000) => {
  usePayPeriodsStore.setState({ byId: { [period.id]: period } });
  useAllowancesStore.setState({
    byId: {
      food: {
        ...meta,
        id: 'food',
        name: 'Groceries',
        categoryId: null,
        flexible: false,
        frequency: 'paycheck',
        monthPaycheck: 'split',
        kind: 'regular',
        startDate: null,
        endDate: null,
        otherMoneyCents: 0,
        splitMode: 'dollars',
        archived: false,
      },
      fun: {
        ...meta,
        id: 'fun',
        name: 'Fun',
        categoryId: null,
        flexible: true,
        frequency: 'paycheck',
        monthPaycheck: 'split',
        kind: 'regular',
        startDate: null,
        endDate: null,
        otherMoneyCents: 0,
        splitMode: 'dollars',
        archived: false,
      },
    },
  });
  const funLimit = { ...limit, id: 'limit_fun_all', allowanceId: 'fun', amountCents: 20000 };
  useSpendingLimitsStore.setState({
    byId: withData ? { [limit.id]: limit, [funLimit.id]: funLimit } : {},
  });
  usePurchasesStore.setState({ byId: withData ? { a: purchase } : {} });
  useIncomeEntriesStore.setState({ byId: { pay: paycheck(incomeCents) } });
  useMiniBudgetFundingStore.setState({ byId: {} });
  useMiniBudgetGroupsStore.setState({ byId: {} });
  useMiniBudgetLinesStore.setState({ byId: {} });
};

const storyMeta = {
  title: 'Views/AllowancesTab',
  component: AllowancesTab,
  args: { periodId: period.id, periodLabel: 'Dec 18', today: '2026-12-20' },
} satisfies Meta<typeof AllowancesTab>;
export default storyMeta;
type Story = StoryObj<typeof storyMeta>;

export const WithSpending: Story = { beforeEach: () => setUp(true) };
export const Empty: Story = { beforeEach: () => setUp(false) };
/** Bills and allowances add up to more than the paycheck, so fun money is suggested for trimming. */
export const ShortPaycheck: Story = { beforeEach: () => setUp(true, 50000) };

/** Fun is skipped this paycheck ($0, nothing spent), so it moves to the "Skipped" list. */
export const WithSkippedAllowance: Story = {
  beforeEach: () => {
    setUp(true);
    const limits = useSpendingLimitsStore.getState().byId;
    const skip = {
      ...limit,
      id: 'limit_fun_period',
      allowanceId: 'fun',
      periodId: period.id,
      amountCents: 0,
    };
    useSpendingLimitsStore.setState({ byId: { ...limits, [skip.id]: skip } });
  },
};

/** A Christmas mini budget is open during this paycheck, so it gets its own card. */
export const WithMiniBudget: Story = {
  beforeEach: () => {
    setUp(true);
    const allowances = useAllowancesStore.getState().byId;
    useAllowancesStore.setState({
      byId: {
        ...allowances,
        xmas: {
          ...meta,
          id: 'xmas',
          name: 'Christmas',
          categoryId: null,
          flexible: false,
          frequency: 'paycheck',
          monthPaycheck: 'split',
          kind: 'miniBudget',
          startDate: '2026-12-01',
          endDate: '2026-12-24',
          otherMoneyCents: 20000,
          splitMode: 'dollars',
          archived: false,
        },
      },
    });
    useMiniBudgetFundingStore.setState({
      byId: {
        f1: {
          ...meta,
          id: 'f1',
          allowanceId: 'xmas',
          source: 'paycheck',
          transferStatus: 'planned',
          transferredCents: 0,
          periodId: period.id,
          goalId: null,
          amountCents: 30000,
        },
      },
    });
    useMiniBudgetGroupsStore.setState({
      byId: { kids: { ...meta, id: 'kids', allowanceId: 'xmas', name: 'Kids', sortOrder: 0 } },
    });
    useMiniBudgetLinesStore.setState({
      byId: {
        ava: {
          ...meta,
          id: 'ava',
          allowanceId: 'xmas',
          groupId: 'kids',
          name: 'Ava',
          plannedCents: 40000,
          sortOrder: 0,
        },
      },
    });
  },
};
