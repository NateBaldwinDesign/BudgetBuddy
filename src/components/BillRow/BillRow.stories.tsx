import { fn } from 'storybook/test';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { BillRow } from './BillRow';

const meta = {
  title: 'Components/BillRow',
  component: BillRow,
  args: { name: 'Internet', dueDate: '2026-12-10', amountCents: 7500, categoryName: 'Internet' },
  decorators: [
    (Story) => (
      <ul style={{ margin: 0, padding: 0 }}>
        <Story />
      </ul>
    ),
  ],
} satisfies Meta<typeof BillRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Unpaid: Story = {};
export const Paid: Story = { args: { isPaid: true } };
export const AutoPay: Story = { args: { isAutoPay: true } };
export const Estimated: Story = {
  args: { name: 'Electric', amountCents: 14000, isEstimated: true },
};
export const Overdue: Story = { args: { isOverdue: true } };
export const Locked: Story = { args: { isLocked: true } };
export const Moved: Story = { args: { isMoved: true, isLocked: true } };
export const PayoffPlanned: Story = { args: { isPayoffPlanned: true } };
export const WithPaidToggle: Story = { args: { onTogglePaid: fn(), onPress: fn() } };
export const WithPaidTogglePaid: Story = {
  args: { onTogglePaid: fn(), onPress: fn(), isPaid: true },
};

/** Several rows side by side. Narrow the canvas to see them stack like on a phone. */
export const WithMoreMenu: Story = {
  args: {
    onTogglePaid: fn(),
    onPress: fn(),
    actions: [
      { id: 'previous', label: 'Move to previous paycheck', description: 'Dec 4', onAction: fn() },
      {
        id: 'next',
        label: 'Move to next paycheck',
        description: 'Jan 1 · Would be paid late',
        isWarning: true,
        onAction: fn(),
      },
    ],
  },
};
export const List: Story = {
  render: () => (
    <>
      <BillRow
        name="Mortgage"
        dueDate="2026-12-01"
        amountCents={185000}
        categoryName="Home"
        isAutoPay
        isPaid
        onTogglePaid={fn()}
        onPress={fn()}
      />
      <BillRow
        name="Electric"
        dueDate="2026-12-08"
        amountCents={14000}
        categoryName="Utilities"
        isEstimated
        onTogglePaid={fn()}
        onPress={fn()}
      />
      <BillRow
        name="Internet"
        dueDate="2026-12-10"
        amountCents={7500}
        categoryName="Utilities"
        isAutoPay
        onTogglePaid={fn()}
        onPress={fn()}
      />
      <BillRow
        name="Car loan"
        dueDate="2026-12-03"
        amountCents={42000}
        isOverdue
        onTogglePaid={fn()}
        onPress={fn()}
      />
    </>
  ),
};
