import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { useCategoriesStore, useSpendingLimitsStore } from '../../data/stores/entityStores';
import { LimitsSheet } from './LimitsSheet';

const meta = { updatedAt: '2026-12-01T00:00:00.000Z', updatedBy: 'story', deleted: false };

const storyMeta = {
  title: 'Views/LimitsSheet',
  component: LimitsSheet,
  args: { isOpen: true, periodId: 'pay-2026-12-18', onClose: fn() },
  beforeEach: () => {
    useCategoriesStore.setState({
      byId: Object.fromEntries(
        ['Groceries', 'Gas', 'Household needs', 'Entertainment'].map((name) => [
          name,
          { ...meta, id: name, name, archived: false },
        ]),
      ),
    });
    useSpendingLimitsStore.setState({
      byId: {
        limit_Groceries_all: {
          ...meta,
          id: 'limit_Groceries_all',
          categoryId: 'Groceries',
          periodId: null,
          amountCents: 40000,
        },
      },
    });
  },
} satisfies Meta<typeof LimitsSheet>;
export default storyMeta;
type Story = StoryObj<typeof storyMeta>;

export const WithOneLimit: Story = {};
