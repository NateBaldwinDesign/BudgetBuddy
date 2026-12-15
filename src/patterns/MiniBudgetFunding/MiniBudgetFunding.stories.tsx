import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn, userEvent, within } from 'storybook/test';
import { MiniBudgetFunding } from './MiniBudgetFunding';

const paycheckRow = {
  id: 'f1',
  source: 'paycheck',
  sourceId: 'p1',
  label: 'Dec 4 paycheck',
  cents: 20000,
  transferStatus: 'planned',
} as const;

const meta = {
  title: 'Patterns/MiniBudgetFunding',
  component: MiniBudgetFunding,
  args: {
    rows: [
      paycheckRow,
      { id: 'f2', source: 'savings', sourceId: 'g1', label: 'From Christmas fund', cents: 30000 },
    ],
    paychecks: [
      { value: 'p1', label: 'Dec 4 paycheck' },
      { value: 'p2', label: 'Dec 18 paycheck' },
    ],
    goals: [
      { value: 'g1', label: 'Christmas fund ($500.00 saved)' },
      { value: 'g2', label: 'Vacation ($1,200.00 saved)' },
    ],
    onSave: fn(),
    onRemove: fn(),
  },
} satisfies Meta<typeof MiniBudgetFunding>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithMoneyIn: Story = {};
export const Empty: Story = { args: { rows: [] } };
export const NoSavingsGoals: Story = { args: { rows: [], goals: [] } };
export const Planned: Story = {
  args: { rows: [paycheckRow], initialEditingId: 'f1' },
};
export const Transferred: Story = {
  args: {
    rows: [{ ...paycheckRow, transferStatus: 'transferred', transferredCents: 20000 }],
    initialEditingId: 'f1',
  },
};
export const NoTransferNeeded: Story = {
  args: {
    rows: [{ ...paycheckRow, transferStatus: 'notNeeded' }],
    initialEditingId: 'f1',
  },
};
export const NeedsChecking: Story = {
  args: {
    rows: [{ ...paycheckRow, transferStatus: 'untracked' }],
    initialEditingId: 'f1',
  },
};
export const PlannedWithEarlierMovement: Story = {
  args: {
    rows: [{ ...paycheckRow, cents: 25000, transferredCents: 20000 }],
    initialEditingId: 'f1',
  },
};
export const RevisedCompletedAmount: Story = {
  ...Transferred,
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    const amount = body.getByRole('textbox', { name: 'Amount' });
    await userEvent.clear(amount);
    await userEvent.type(amount, '25000');
  },
};
export const Saving: Story = {
  ...Planned,
  args: {
    ...Planned.args,
    onSave: fn(() => new Promise<void>(() => undefined)),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement.ownerDocument.body).getByRole('button', { name: 'Save' }),
    );
  },
};
export const SaveFailed: Story = {
  ...Planned,
  args: {
    ...Planned.args,
    onSave: fn(async () => {
      throw new Error('Could not save your changes. Try again.');
    }),
  },
  play: Saving.play,
};
export const SavingsFunding: Story = {
  args: { initialEditingId: 'f2' },
};
