import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import {
  AllowanceSchema,
  MiniBudgetFundingSchema,
  MiniBudgetSavingsLinkSchema,
  SavingsGoalSchema,
  SavingsPlanSchema,
  PurchaseSchema,
} from '../../data/schemas';
import {
  ENTITY_STORES,
  useAllowancesStore,
  useMiniBudgetFundingStore,
  useMiniBudgetSavingsLinksStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSavingsGoalsStore,
  useSavingsPlansStore,
} from '../../data/stores/entityStores';
import { todayPlainDate } from '../../functions/plainDate';
import { MiniBudgetPage } from './MiniBudgetPage';

const metadata = { updatedAt: '2026-10-01T00:00:00Z', updatedBy: 'story', deleted: false };
const today = todayPlainDate();
function setUp(target: number | null = 24000) {
  const stores: { setState: (state: { byId: Record<string, never>; status: 'ready' }) => void }[] =
    Object.values(ENTITY_STORES);
  for (const store of stores) store.setState({ byId: {}, status: 'ready' });
  const budget = AllowanceSchema.parse({
    ...metadata,
    id: 'holiday',
    name: 'Holiday',
    kind: 'miniBudget',
    spendingTargetCents: target,
    otherMoneyCents: 0,
  });
  useAllowancesStore.setState({ byId: { holiday: budget }, save: fn() });
  usePayPeriodsStore.setState({
    byId: {
      current: {
        ...metadata,
        id: 'current',
        startDate: today,
        endDate: today,
        status: 'open',
        carryoverCents: null,
        balanceCorrectionCents: null,
        leftoverChoice: null,
        leftoverAmountCents: null,
      },
    },
  });
  const purchase = PurchaseSchema.parse({
    ...metadata,
    id: 'purchase',
    allowanceId: budget.id,
    date: today,
    periodId: 'current',
    amountCents: 7000,
  });
  usePurchasesStore.setState({ byId: { purchase } });
}
const meta = {
  title: 'Pages/MiniBudgetPage',
  component: MiniBudgetPage,
  args: { params: { id: 'holiday' } },
  beforeEach: () => setUp(),
} satisfies Meta<typeof MiniBudgetPage>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Unfunded: Story = {};
export const UnsetTarget: Story = { beforeEach: () => setUp(null) };
export const ZeroTarget: Story = { beforeEach: () => setUp(0) };
export const NeedsSourceChoice: Story = {
  beforeEach: () => {
    setUp();
    const budget = useAllowancesStore.getState().byId.holiday;
    if (!budget) return;
    useAllowancesStore.setState({ byId: { holiday: { ...budget, otherMoneyCents: 9000 } } });
  },
};
export const SamePaycheckReserve: Story = {
  beforeEach: () => {
    setUp();
    const funding = MiniBudgetFundingSchema.parse({
      ...metadata,
      id: 'funding',
      allowanceId: 'holiday',
      source: 'paycheck',
      periodId: 'current',
      amountCents: 18000,
      transferStatus: 'planned',
    });
    useMiniBudgetFundingStore.setState({ byId: { funding } });
  },
};
export const LinkedSavings: Story = {
  beforeEach: () => {
    setUp();
    const goal = SavingsGoalSchema.parse({
      ...metadata,
      id: 'goal',
      name: 'Holiday savings',
      balanceCents: 9000,
    });
    const link = MiniBudgetSavingsLinkSchema.parse({
      ...metadata,
      id: 'link',
      allowanceId: 'holiday',
      goalId: goal.id,
      linkedDate: today,
    });
    const plan = SavingsPlanSchema.parse({
      ...metadata,
      id: 'plan',
      goalId: goal.id,
      periodId: 'current',
      date: today,
      amountCents: 12000,
    });
    useSavingsGoalsStore.setState({ byId: { goal } });
    useMiniBudgetSavingsLinksStore.setState({ byId: { link } });
    useSavingsPlansStore.setState({ byId: { plan } });
  },
};
export const Loading: Story = {
  beforeEach: () => {
    setUp();
    useAllowancesStore.setState({ byId: {}, status: 'loading' });
  },
};
export const MissingBudget: Story = { args: { params: { id: 'missing' } } };
export const LoadFailed: Story = {
  beforeEach: () => {
    setUp();
    useAllowancesStore.setState({
      status: 'error',
      error: 'Saved information could not be read. Try loading it again.',
    });
  },
};
export const TargetSaveFailed: Story = {
  beforeEach: () => {
    setUp();
    useAllowancesStore.setState({
      save: fn(async () => {
        throw new Error('Could not save the target. Try again.');
      }),
    });
  },
};
