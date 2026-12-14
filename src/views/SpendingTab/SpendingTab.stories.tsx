import type { Meta, StoryObj } from '@storybook/react-vite';
import type { PayPeriod, Purchase, SpendingLimit } from '../../data/schemas';
import {
  useAllowancesStore,
  useIncomeEntriesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { SpendingTab } from './SpendingTab';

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
};

const storyMeta = {
  title: 'Views/SpendingTab',
  component: SpendingTab,
  args: { periodId: period.id, periodLabel: 'Dec 18', today: '2026-12-20' },
} satisfies Meta<typeof SpendingTab>;
export default storyMeta;
type Story = StoryObj<typeof storyMeta>;

export const WithSpending: Story = { beforeEach: () => setUp(true) };
export const Empty: Story = { beforeEach: () => setUp(false) };
/** Bills and allowances add up to more than the paycheck, so fun money is suggested for trimming. */
export const ShortPaycheck: Story = { beforeEach: () => setUp(true, 50000) };
