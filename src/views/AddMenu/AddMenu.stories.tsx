import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn, userEvent, within } from 'storybook/test';
import type { Allowance, PayPeriod } from '../../data/schemas';
import {
  useAllowancesStore,
  useMiniBudgetFundingStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePayPeriodsStore,
  usePurchasesStore,
} from '../../data/stores/entityStores';
import { AddMenu } from './AddMenu';

const meta = { updatedAt: '2026-12-01T00:00:00.000Z', updatedBy: 'story', deleted: false };
const period: PayPeriod = {
  ...meta,
  id: 'pay-2026-12-18',
  startDate: '2026-12-18',
  endDate: '2026-12-31',
  leftoverChoice: null,
  leftoverAmountCents: null,
  carryoverCents: null,
  balanceCorrectionCents: null,
  status: 'open',
};
const christmas: Allowance = {
  ...meta,
  id: 'xmas',
  name: 'Christmas',
  categoryId: null,
  flexible: false,
  frequency: 'paycheck',
  monthPaycheck: 'split',
  kind: 'miniBudget',
  startDate: '2026-12-01',
  endDate: '2026-12-24',
  otherMoneyCents: 0,
  splitMode: 'dollars',
  archived: false,
};

const setUp = (withMiniBudget: boolean) => {
  usePayPeriodsStore.setState({ byId: { [period.id]: period } });
  useAllowancesStore.setState({ byId: withMiniBudget ? { xmas: christmas } : {} });
  usePurchasesStore.setState({ byId: {} });
  useMiniBudgetFundingStore.setState({ byId: {} });
  useMiniBudgetGroupsStore.setState({ byId: {} });
  useMiniBudgetLinesStore.setState({ byId: {} });
};

const openMenu = async ({ canvasElement }: { canvasElement: HTMLElement }) => {
  await userEvent.click(within(canvasElement).getByRole('button', { name: 'Add' }));
};

const storyMeta = {
  title: 'Views/AddMenu',
  component: AddMenu,
  args: { periodId: period.id, today: '2026-12-20', onAddMoneyIn: fn() },
} satisfies Meta<typeof AddMenu>;
export default storyMeta;
type Story = StoryObj<typeof storyMeta>;

export const Closed: Story = { beforeEach: () => setUp(false) };
export const Open: Story = { beforeEach: () => setUp(false), play: openMenu };
/** A mini budget open this paycheck adds "Add money to Christmas". */
export const WithMiniBudget: Story = { beforeEach: () => setUp(true), play: openMenu };
