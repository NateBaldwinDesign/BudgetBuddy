import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { useAllowancesStore } from '../../data/stores/entityStores';
import { AddPurchaseButton } from './AddPurchaseButton';
import { PurchaseSheet } from './PurchaseSheet';

const meta = { updatedAt: '2026-12-01T00:00:00.000Z', updatedBy: 'story', deleted: false };
const seedAllowances = () =>
  useAllowancesStore.setState({
    byId: Object.fromEntries(
      ['Groceries', 'Gas', 'Household needs', 'Entertainment'].map((name) => [
        name,
        {
          ...meta,
          id: name,
          name,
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
      ]),
    ),
  });

const storyMeta = {
  title: 'Views/PurchaseSheet',
  component: PurchaseSheet,
  args: { isOpen: true, purchase: null, today: '2026-12-20', onClose: fn() },
  beforeEach: seedAllowances,
} satisfies Meta<typeof PurchaseSheet>;
export default storyMeta;
type Story = StoryObj<typeof storyMeta>;

export const NewPurchase: Story = {};
export const FromBankFile: Story = {
  args: { draft: { amountCents: 6125, date: '2026-12-07', merchant: 'Grocery Mart' } },
};
export const EditPurchase: Story = {
  args: {
    purchase: {
      ...meta,
      id: 'p1',
      date: '2026-12-19',
      amountCents: 4250,
      allowanceId: 'Groceries',
      periodId: 'pay-2026-12-18',
      note: 'Costco',
      enteredBy: 'story',
      miniBudgetLineId: null,
      merchant: '',
    },
  },
};
export const FloatingButton: Story = { render: () => <AddPurchaseButton today="2026-12-20" /> };
