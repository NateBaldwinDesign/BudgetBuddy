import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import type { Allowance, Category } from '../../data/schemas';
import { AllowanceManager } from './AllowanceManager';

const meta = {
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
};
const allowance = (id: string, name: string, extra: Partial<Allowance> = {}): Allowance => ({
  ...meta,
  id,
  name,
  categoryId: null,
  flexible: false,
  frequency: 'paycheck',
  monthPaycheck: 'split',
  archived: false,
  ...extra,
});
const categories: Category[] = [
  { ...meta, id: 'car', name: 'Car', archived: false },
  { ...meta, id: 'cards', name: 'Credit cards', archived: false },
];

const storyMeta = {
  title: 'Patterns/AllowanceManager',
  component: AllowanceManager,
  args: {
    allowances: [
      allowance('gas', 'Gas', { categoryId: 'car' }),
      allowance('fun', 'Fun money', { flexible: true }),
      allowance('food', 'Groceries', { frequency: 'month', monthPaycheck: 'first' }),
      allowance('paydown', 'Card paydown', { categoryId: 'cards' }),
      allowance('old', 'Old stuff', { archived: true }),
    ],
    categories,
    usedAllowanceIds: new Set(['gas']),
    usualAmounts: new Map([
      ['gas', 12000],
      ['food', 60000],
      ['paydown', 5000],
    ]),
    onAdd: fn(),
    onSave: fn(),
    onSetArchived: fn(),
    onRemove: fn(),
  },
} satisfies Meta<typeof AllowanceManager>;
export default storyMeta;
type Story = StoryObj<typeof storyMeta>;

export const Default: Story = {};
export const Empty: Story = { args: { allowances: [] } };
export const NoMatches: Story = {
  args: { visibleIds: new Set(), emptyState: <p>No allowances match</p> },
};
