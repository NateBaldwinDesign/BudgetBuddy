import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import type { BalanceSuggestion } from '../../functions/suggestBalance';
import { BalanceReview } from './BalanceReview';

const before = [
  { periodId: 'p1', startDate: '2026-12-04', totalCents: 7500 },
  { periodId: 'p2', startDate: '2026-12-18', totalCents: 34100 },
  { periodId: 'p3', startDate: '2027-01-01', totalCents: 157500 },
  { periodId: 'p4', startDate: '2027-01-15', totalCents: 12000 },
];
const withMoves: BalanceSuggestion = {
  before,
  after: before,
  moves: [
    {
      itemId: 'mortgage',
      name: 'Mortgage',
      amountCents: 150000,
      fromPeriodId: 'p3',
      toPeriodId: 'p2',
      dueDate: '2027-01-01',
      payBy: '2027-01-01',
    },
    {
      itemId: 'verizon',
      name: 'Verizon',
      amountCents: 34100,
      fromPeriodId: 'p2',
      toPeriodId: 'p1',
      dueDate: '2026-12-22',
      payBy: '2026-12-25',
    },
  ],
};

const meta = {
  title: 'Views/BalanceReview',
  component: BalanceReview,
  args: { suggestion: withMoves, onApply: fn(), onCancel: fn() },
} satisfies Meta<typeof BalanceReview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Moves: Story = {};
export const Applying: Story = { args: { isPending: true } };
const even = before.map((total, index) => ({ ...total, totalCents: 100000 - index * 2000 }));
export const AlreadyBalanced: Story = {
  args: { suggestion: { before: even, after: even, moves: [] } },
};
export const AsEvenAsPossible: Story = {
  args: { suggestion: { before, after: before, moves: [] } },
};
export const NotEnoughData: Story = {
  args: { suggestion: { before: before.slice(0, 1), after: [], moves: [] } },
};
