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
    today: '2026-10-03',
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
export const LinkedPendingPlan: Story = {
  args: {
    linkedGoal: { id: 'g1', name: 'Holiday', balanceCents: 0, pendingCents: 28000 },
    onUnlink: fn(),
    rows: [{ ...paycheckRow, isCanonical: true }],
  },
};
export const LinkedActualSavings: Story = {
  args: {
    linkedGoal: { id: 'g1', name: 'Holiday', balanceCents: 16000, pendingCents: 0 },
    onUnlink: fn(),
    rows: [],
  },
};
export const UnlinkPreview: Story = {
  ...LinkedActualSavings,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement.ownerDocument.body).getByRole('button', { name: 'Unlink savings goal' }),
    );
  },
};
export const LinkPreview: Story = {
  args: {
    rows: [],
    onLink: fn(),
    goalPreviews: { g1: { actualCents: 50000, pendingCents: 12000, manualCents: 0 } },
  },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(body.getByRole('button', { name: 'Link savings goal' }));
    await userEvent.click(body.getByRole('button', { name: /Dedicated savings goal/ }));
    await userEvent.click(body.getByRole('option', { name: 'Christmas fund ($500.00 saved)' }));
  },
};
export const NeedsAvailability: Story = {
  args: {
    rows: [
      {
        id: 'other',
        source: 'other',
        sourceId: '',
        label: 'Existing cash',
        cents: 9000,
        needsAvailability: true,
      },
    ],
    initialEditingId: 'other',
    onAvailability: fn(),
    issues: ['Existing cash needs its availability date confirmed.'],
  },
};
export const CanonicalDeposit: Story = {
  args: {
    rows: [
      {
        id: 'deposit',
        source: 'savings',
        sourceId: 'g1',
        label: 'Linked deposit',
        cents: 9000,
        availableDate: '2026-10-03',
        isCanonical: true,
      },
    ],
    initialEditingId: 'deposit',
  },
};
export const ReleasePreview: Story = {
  args: { availableCents: 6500, onRelease: fn() },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(body.getByRole('button', { name: 'Release reserved money' }));
    await userEvent.type(body.getByRole('textbox', { name: 'Amount to release' }), '2500');
    await userEvent.click(body.getByRole('button', { name: /Destination paycheck/ }));
    await userEvent.click(body.getByRole('option', { name: 'Dec 18 paycheck' }));
  },
};
export const NoEligibleReserve: Story = { args: { availableCents: 0, onRelease: fn(), rows: [] } };
export const ConsumedSourceError: Story = {
  args: {
    initialEditingId: 'f2',
    onRemove: fn(async () => {
      throw new Error(
        'This reserve has already paid for purchases. Release only its unused money.',
      );
    }),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement.ownerDocument.body).getByRole('button', { name: 'Remove' }),
    );
  },
};
export const WaitingToSync: Story = {
  args: {
    issues: [
      'Waiting to sync. Source information is incomplete; reconnect before changing this reserve.',
    ],
  },
};
export const SourceConflict: Story = {
  args: {
    issues: ['This savings goal has more than one active link. Choose which link to keep.'],
    onLink: fn(),
  },
};
export const EarlierAvailabilityConfirmation: Story = {
  ...NeedsAvailability,
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement.ownerDocument.body).getByRole('radio', {
        name: 'Review earlier availability',
      }),
    );
  },
};
export const OtherMoneyAddition: Story = {
  args: { rows: [] },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(body.getByRole('button', { name: 'Add money' }));
    await userEvent.click(body.getByRole('radio', { name: 'Other money' }));
  },
};
