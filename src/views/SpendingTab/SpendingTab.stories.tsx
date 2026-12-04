import type { Meta, StoryObj } from '@storybook/react-vite';
import type { PayPeriod, Purchase, SpendingLimit } from '../../data/schemas';
import {
  useCategoriesStore,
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
  status: 'open',
};
const limit: SpendingLimit = {
  ...meta,
  id: 'limit_food_all',
  categoryId: 'food',
  periodId: null,
  amountCents: 40000,
};
const purchase: Purchase = {
  ...meta,
  id: 'a',
  date: '2026-12-19',
  amountCents: 31000,
  categoryId: 'food',
  periodId: period.id,
  note: 'Costco',
  enteredBy: 'story',
};

const setUp = (withData: boolean) => {
  usePayPeriodsStore.setState({ byId: { [period.id]: period } });
  useCategoriesStore.setState({
    byId: { food: { ...meta, id: 'food', name: 'Groceries', archived: false } },
  });
  useSpendingLimitsStore.setState({ byId: withData ? { [limit.id]: limit } : {} });
  usePurchasesStore.setState({ byId: withData ? { a: purchase } : {} });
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
