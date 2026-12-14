import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn, userEvent, within } from 'storybook/test';
import { SavingsGoalSchema } from '../../data/schemas';
import {
  useAllowancesStore,
  usePurchasesStore,
  useSavingsGoalsStore,
} from '../../data/stores/entityStores';
import { AddPurchaseButton } from './AddPurchaseButton';
import { PurchaseSheet } from './PurchaseSheet';

const meta = { updatedAt: '2026-12-01T00:00:00.000Z', updatedBy: 'story', deleted: false };
const seedAllowances = () => {
  useSavingsGoalsStore.setState({
    status: 'ready',
    byId: {
      trip: SavingsGoalSchema.parse({
        ...meta,
        id: 'trip',
        name: 'Trip',
        balanceCents: 20000,
      }),
    },
  });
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
};

const storyMeta = {
  title: 'Views/PurchaseSheet',
  component: PurchaseSheet,
  args: { isOpen: true, purchase: null, today: '2026-12-20', onClose: fn() },
  beforeEach: seedAllowances,
} satisfies Meta<typeof PurchaseSheet>;
export default storyMeta;
type Story = StoryObj<typeof storyMeta>;

export const NewPurchase: Story = {};
export const TransferToSavings: Story = {
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement.ownerDocument.body).getByRole('radio', {
        name: 'Transfer to savings',
      }),
    );
  },
};
export const FromBankFile: Story = {
  args: { draft: { amountCents: 6125, date: '2026-12-07', merchant: 'Grocery Mart' } },
};
const existingPurchase = {
  ...meta,
  id: 'p1',
  date: '2026-12-19',
  amountCents: 4250,
  allowanceId: 'Groceries',
  periodId: 'pay-2026-12-18',
  note: 'Weekly groceries',
  enteredBy: 'story',
  miniBudgetLineId: null,
  merchant: 'Walmart',
  splitId: null,
};
export const EditPurchase: Story = {
  args: { purchase: existingPurchase },
};
export const ReviewBankAmount: Story = {
  args: { purchase: existingPurchase, bankAmountCents: 4286 },
};
export const ReviewLowerBankAmount: Story = {
  args: { purchase: existingPurchase, bankAmountCents: 4200 },
};
const splitPart = (id: string, amountCents: number, allowanceId: string) => ({
  ...meta,
  id,
  date: '2026-12-19',
  amountCents,
  allowanceId,
  periodId: 'pay-2026-12-18',
  note: '',
  enteredBy: 'story',
  miniBudgetLineId: null,
  merchant: 'Target',
  splitId: 'split',
});
/** Opening one part of a split purchase shows every part. */
export const EditSplitPurchase: Story = {
  args: { purchase: splitPart('s1', 6000, 'Groceries') },
  beforeEach: () => {
    seedAllowances();
    usePurchasesStore.setState({
      byId: {
        s1: splitPart('s1', 6000, 'Groceries'),
        s2: splitPart('s2', 4000, 'Household needs'),
      },
    });
  },
};
export const ReviewSplitBankAmount: Story = {
  ...EditSplitPurchase,
  args: { purchase: splitPart('s1', 6000, 'Groceries'), bankAmountCents: 10036 },
};
export const FloatingButton: Story = { render: () => <AddPurchaseButton today="2026-12-20" /> };
