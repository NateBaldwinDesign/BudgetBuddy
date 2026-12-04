import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { useCategoriesStore } from '../../data/stores/entityStores';
import { AddPurchaseButton } from './AddPurchaseButton';
import { PurchaseSheet } from './PurchaseSheet';

const meta = { updatedAt: '2026-12-01T00:00:00.000Z', updatedBy: 'story', deleted: false };
const seedCategories = () =>
  useCategoriesStore.setState({
    byId: Object.fromEntries(
      ['Groceries', 'Gas', 'Household needs', 'Entertainment'].map((name) => [
        name,
        { ...meta, id: name, name, archived: false, flexible: false },
      ]),
    ),
  });

const storyMeta = {
  title: 'Views/PurchaseSheet',
  component: PurchaseSheet,
  args: { isOpen: true, purchase: null, today: '2026-12-20', onClose: fn() },
  beforeEach: seedCategories,
} satisfies Meta<typeof PurchaseSheet>;
export default storyMeta;
type Story = StoryObj<typeof storyMeta>;

export const NewPurchase: Story = {};
export const EditPurchase: Story = {
  args: {
    purchase: {
      ...meta,
      id: 'p1',
      date: '2026-12-19',
      amountCents: 4250,
      categoryId: 'Groceries',
      periodId: 'pay-2026-12-18',
      note: 'Costco',
      enteredBy: 'story',
    },
  },
};
export const FloatingButton: Story = { render: () => <AddPurchaseButton today="2026-12-20" /> };
