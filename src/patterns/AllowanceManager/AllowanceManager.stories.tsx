import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import type { Allowance } from '../../data/schemas';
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
  kind: 'regular',
  startDate: null,
  endDate: null,
  otherMoneyCents: 0,
  splitMode: 'dollars',
  archived: false,
  ...extra,
});
const storyMeta = {
  title: 'Patterns/AllowanceManager',
  component: AllowanceManager,
  args: {
    allowances: [
      allowance('gas', 'Gas'),
      allowance('fun', 'Fun money', { flexible: true }),
      allowance('food', 'Groceries', { frequency: 'month', monthPaycheck: 'first' }),
      allowance('paydown', 'Card paydown'),
      allowance('xmas', 'Christmas', {
        kind: 'miniBudget',
        startDate: '2026-12-01',
        endDate: '2026-12-24',
      }),
      allowance('old', 'Old stuff', { archived: true }),
    ],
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
    onAddMiniBudget: fn(),
    onOpen: fn(),
  },
} satisfies Meta<typeof AllowanceManager>;
export default storyMeta;
type Story = StoryObj<typeof storyMeta>;

export const Default: Story = {};
export const Empty: Story = { args: { allowances: [] } };
export const NoMatches: Story = {
  args: { visibleIds: new Set(), emptyState: <p>No allowances match</p> },
};
