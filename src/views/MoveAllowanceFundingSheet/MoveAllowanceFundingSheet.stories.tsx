import type { Meta, StoryObj } from '@storybook/react-vite';
import { userEvent, within } from 'storybook/test';
import { AllowanceSchema, PayPeriodSchema } from '../../data/schemas';
import { usePayPeriodsStore } from '../../data/stores/entityStores';
import type { FundingMovePreview } from '../../data/stores/allowanceFundingActions';
import {
  MoveAllowanceFundingSheet,
  type MoveAllowanceFundingSheetProps,
} from './MoveAllowanceFundingSheet';

const metadata = { updatedAt: '2027-01-01T00:00:00.000Z', updatedBy: 'story', deleted: false };
const candidates: Awaited<ReturnType<NonNullable<MoveAllowanceFundingSheetProps['loadFunding']>>> =
  ['Groceries', 'Gasoline', 'Household needs'].map((name, index) => ({
    allowance: AllowanceSchema.parse({
      ...metadata,
      id: `allowance-${index}`,
      name,
      frequency: 'month',
      monthPaycheck: 'second',
    }),
    windows: [
      {
        id: `allowance-${index}_2027-01`,
        allowanceId: `allowance-${index}`,
        month: '2027-01',
        periodId: 'second',
        amountCents: 100000,
        startDate: '2027-01-29',
        nextDate: '2027-02-26',
        lots: [{ periodId: 'second', amountCents: 100000, usedCents: 20000 }],
      },
    ],
    issues: [],
  }));
const meta = {
  title: 'Views/MoveAllowanceFundingSheet',
  component: MoveAllowanceFundingSheet,
  args: {
    periodId: 'first',
    today: '2027-01-15',
    onClose: () => undefined,
    loadFunding: async () => candidates,
    reviewMove: async (request) =>
      ({
        id: 'story-move',
        request,
        revision: 'story',
        proposal: {
          scope: request.scope,
          placement: 'first',
          effectiveDate: '2027-01-15',
          destinationPeriodId: 'first',
          resolves: [],
          entries: candidates
            .filter((row) => request.allowanceIds.includes(row.allowance.id))
            .map((row) => ({
              allowanceId: row.allowance.id,
              windowId: `${row.allowance.id}_2027-01`,
              month: '2027-01',
              sourcePeriodId: 'second',
              amountCents: 100000,
              movableCents: 80000,
              protectedCents: 20000,
              legacyPaycheck: 'second',
              parentChangeId: null,
              purchases: [],
            })),
        },
        impacts: [
          {
            periodId: 'first',
            date: '2027-01-15',
            allowancesBeforeCents: 0,
            allowancesAfterCents: 80000 * request.allowanceIds.length,
            carryoverChangeCents: 0,
            remainingChangeCents: -80000 * request.allowanceIds.length,
          },
        ],
        nextDates: Object.fromEntries(
          request.allowanceIds.map((id) => [id, ['2027-01-15', '2027-02-12', '2027-03-12']]),
        ),
      }) satisfies FundingMovePreview,
    applyMove: async () => undefined,
  },
  beforeEach: () => {
    usePayPeriodsStore.setState({
      byId: Object.fromEntries(
        [
          { id: 'first', startDate: '2027-01-15', endDate: '2027-01-28' },
          { id: 'second', startDate: '2027-01-29', endDate: '2027-02-11' },
        ].map((period) => [period.id, PayPeriodSchema.parse({ ...metadata, ...period })]),
      ),
      status: 'ready',
    });
  },
} satisfies Meta<typeof MoveAllowanceFundingSheet>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Selection: Story = {};
export const Empty: Story = { args: { loadFunding: async () => [] } };
export const Loading: Story = { args: { loadFunding: () => new Promise(() => undefined) } };
export const ReadError: Story = {
  args: {
    loadFunding: async () => {
      throw new Error('Funding history could not be read. Reopen this paycheck.');
    },
  },
};
export const GroupedPreview: Story = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    for (const candidate of candidates)
      await userEvent.click(
        await page.findByRole('checkbox', { name: new RegExp(candidate.allowance.name) }),
      );
    await userEvent.click(page.getByRole('button', { name: 'Review move' }));
  },
};
export const RecurringPreview: Story = {
  play: async ({ canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await userEvent.click(await page.findByRole('checkbox', { name: /Groceries/ }));
    await userEvent.click(page.getByRole('radio', { name: 'This and future funding' }));
    await userEvent.click(page.getByRole('button', { name: 'Review move' }));
  },
};
export const SaveFailure: Story = {
  args: {
    applyMove: async () => {
      throw new Error('Save failed. Review this move and try again.');
    },
  },
  play: async (context) => {
    await GroupedPreview.play?.(context);
    await userEvent.click(
      await within(context.canvasElement.ownerDocument.body).findByRole('button', {
        name: 'Move funding',
      }),
    );
  },
};
export const StalePreview: Story = {
  ...SaveFailure,
  args: {
    applyMove: async () => {
      throw new Error('Your budget changed. Review it again.');
    },
  },
};
export const FullyConsumed: Story = {
  args: {
    loadFunding: async () =>
      candidates.map((row) => ({
        ...row,
        windows: row.windows.map((window) => ({
          ...window,
          lots: [
            { periodId: 'second', amountCents: window.amountCents, usedCents: window.amountCents },
          ],
        })),
      })),
  },
};
export const Collision: Story = {
  args: {
    reviewMove: async () => {
      throw new Error('Groceries is already funded by this paycheck. Choose another destination.');
    },
  },
  play: GroupedPreview.play,
};
export const SharedConflict: Story = {
  args: {
    loadFunding: async () =>
      candidates.map((row) => ({
        ...row,
        issues: [
          {
            allowanceId: row.allowance.id,
            effectiveDate: '2027-01-15',
            changeIds: ['one', 'two'],
            message: 'Review competing allowance funding moves.',
          },
        ],
      })),
  },
};
