import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import type { Allowance, Purchase } from '../../data/schemas';
import {
  useAllowancesStore,
  useBillOccurrencesStore,
  useIncomeEntriesStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePayPeriodsStore,
  usePurchasesStore,
} from '../../data/stores/entityStores';
import { BankCheckPage } from './BankCheckPage';

const meta = { updatedAt: '2026-12-01T00:00:00.000Z', updatedBy: 'story', deleted: false };
const allowance: Allowance = {
  ...meta,
  id: 'food',
  name: 'Groceries',
  categoryId: null,
  archived: false,
  flexible: false,
  frequency: 'paycheck',
  monthPaycheck: 'split',
  kind: 'regular',
  startDate: null,
  endDate: null,
  otherMoneyCents: 0,
  splitMode: 'dollars',
};
const purchase: Purchase = {
  ...meta,
  id: 'walmart',
  merchant: 'Walmart',
  date: '2026-12-06',
  amountCents: 16000,
  allowanceId: 'food',
  periodId: 'p1',
  note: 'Weekly groceries',
  enteredBy: 'story',
  miniBudgetLineId: null,
  splitId: null,
};
const HEADER = 'Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #';

async function chooseFile(canvasElement: HTMLElement, text: string) {
  const input = canvasElement.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) throw new Error('No bank file input');
  await userEvent.upload(input, new File([text], 'activity.csv', { type: 'text/csv' }));
}

const storyMeta = {
  title: 'Views/BankCheckPage',
  component: BankCheckPage,
  beforeEach: () => {
    usePurchasesStore.setState({ byId: { walmart: purchase } });
    useAllowancesStore.setState({ byId: { food: allowance } });
    useBillOccurrencesStore.setState({ byId: {} });
    useIncomeEntriesStore.setState({ byId: {} });
    useMiniBudgetGroupsStore.setState({ byId: {} });
    useMiniBudgetLinesStore.setState({ byId: {} });
    usePayPeriodsStore.setState({
      byId: {
        p1: {
          ...meta,
          id: 'p1',
          startDate: '2026-12-04',
          endDate: '2026-12-17',
          leftoverChoice: null,
          leftoverAmountCents: null,
          carryoverCents: null,
          balanceCorrectionCents: 0,
          status: 'open',
        },
      },
    });
  },
} satisfies Meta<typeof BankCheckPage>;
export default storyMeta;
type Story = StoryObj<typeof storyMeta>;

export const ChooseBankFile: Story = {};
export const RoundedPurchase: Story = {
  play: async ({ canvasElement }) => {
    await chooseFile(
      canvasElement,
      `${HEADER}\nDEBIT,12/07/2026,Walmart00000000000000 800-555-0100 AR 12/08,-160.36,DEBIT_CARD,,,`,
    );
    await expect(
      within(canvasElement).getByRole('button', { name: 'Review Walmart match' }),
    ).toBeInTheDocument();
  },
};
export const ExactMatch: Story = {
  play: async ({ canvasElement }) => {
    await chooseFile(canvasElement, `${HEADER}\nDEBIT,12/07/2026,WALMART,-160.00,DEBIT_CARD,,,`);
  },
};
export const UnmatchedPurchase: Story = {
  play: async ({ canvasElement }) => {
    await chooseFile(canvasElement, `${HEADER}\nDEBIT,12/07/2026,COFFEE SHOP,-4.50,DEBIT_CARD,,,`);
  },
};
export const EmptyFile: Story = {
  play: async ({ canvasElement }) => {
    await chooseFile(canvasElement, HEADER);
  },
};
export const UnreadableFile: Story = {
  play: async ({ canvasElement }) => {
    await chooseFile(canvasElement, 'Not a Chase checking file');
  },
};
