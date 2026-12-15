import type { Meta, StoryObj } from '@storybook/react-vite';
import type { PayPeriod, Purchase } from '../../data/schemas';
import {
  useAllowancesStore,
  usePayPeriodsStore,
  usePurchasesStore,
} from '../../data/stores/entityStores';
import { PurchasesTab } from './PurchasesTab';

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

const setUp = (withData: boolean) => {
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
    },
  });
  usePurchasesStore.setState({
    byId: withData
      ? {
          a: purchase,
          b: { ...purchase, id: 'b', amountCents: 4500, merchant: 'Maverik', note: 'Gas' },
          c: { ...purchase, id: 'c', amountCents: 2500, allowanceId: null, note: 'Parking' },
        }
      : {},
  });
};

const storyMeta = {
  title: 'Views/PurchasesTab',
  component: PurchasesTab,
  args: { periodId: period.id, today: '2026-12-20' },
} satisfies Meta<typeof PurchasesTab>;
export default storyMeta;
type Story = StoryObj<typeof storyMeta>;

export const WithPurchases: Story = { beforeEach: () => setUp(true) };
export const Empty: Story = { beforeEach: () => setUp(false) };
