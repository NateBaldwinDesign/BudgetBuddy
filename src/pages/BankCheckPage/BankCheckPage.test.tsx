import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import type { BillOccurrence, IncomeEntry, Purchase } from '../../data/schemas';
import { getDatabase } from '../../data/storage/database';
import {
  useBillOccurrencesStore,
  useIncomeEntriesStore,
  usePayPeriodsStore,
  usePurchasesStore,
} from '../../data/stores/entityStores';
import { BankCheckPage } from './BankCheckPage';

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};
const purchase = (id: string, extra: Partial<Purchase>): Purchase => ({
  ...meta,
  id,
  date: '2026-12-05',
  amountCents: 450,
  allowanceId: null,
  periodId: 'p1',
  note: '',
  enteredBy: '',
  miniBudgetLineId: null,
  merchant: '',
  splitId: null,
  ...extra,
});
const occurrence = (id: string, extra: Partial<BillOccurrence>): BillOccurrence => ({
  ...meta,
  id,
  itemId: id,
  itemKind: 'bill',
  name: id,
  categoryId: 'cat',
  dueDate: '2026-12-05',
  originalDueDate: '2026-12-05',
  periodId: 'p1',
  plannedAmountCents: 8000,
  actualAmountCents: null,
  isPaid: false,
  paidDate: null,
  paidBy: null,
  locked: false,
  plannedPayoff: false,
  notes: '',
  ...extra,
});
const income = (id: string, extra: Partial<IncomeEntry>): IncomeEntry => ({
  ...meta,
  id,
  sourceId: null,
  source: 'paycheck',
  name: 'Paycheck',
  date: '2026-12-05',
  periodId: 'p1',
  expectedCents: 250000,
  actualCents: null,
  isReceived: true,
  notes: '',
  ...extra,
});

const csv = (...rows: string[]) =>
  ['Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #', ...rows].join('\n');

async function chooseFile(container: HTMLElement, text: string) {
  const input = container.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) throw new Error('No file input');
  await userEvent.upload(input, new File([text], 'activity.csv', { type: 'text/csv' }));
}

describe('BankCheckPage', () => {
  beforeEach(() => {
    usePurchasesStore.setState({
      byId: {
        coffee: purchase('coffee', { merchant: 'Coffee Shop' }),
        pending: purchase('pending', {
          merchant: 'Hardware Store',
          date: '2026-12-12',
          amountCents: 2000,
        }),
      },
    });
    useBillOccurrencesStore.setState({ byId: { phone: occurrence('phone', { name: 'Phone' }) } });
    useIncomeEntriesStore.setState({ byId: { pay: income('pay', {}) } });
  });

  it('explains how to download the file before one is chosen', () => {
    render(<BankCheckPage />);
    expect(screen.getByText(/Download account activity/)).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /match/ })).not.toBeInTheDocument();
  });

  it('sorts the bank file into groups and shows the balance and dates', async () => {
    const { container } = render(<BankCheckPage />);
    await chooseFile(
      container,
      csv(
        'DEBIT,12/06/2026,COFFEE SHOP #12345 DENVER CO,-4.50,DEBIT_CARD,900.00,,',
        'DEBIT,12/06/2026,PHONE CO PMT PPD ID: 1234567890,-80.00,ACH_DEBIT, ,,',
        'DEBIT,12/07/2026,GROCERY MART,-61.25,DEBIT_CARD,838.75,,',
        'CREDIT,12/05/2026,ACME PAYROLL PPD ID: 1234567890,2500.00,ACH_CREDIT, ,,',
        'DEBIT,12/08/2026,Online Transfer to SAV ...1234 transaction#: 12345678901,-100.00,ACCT_XFER, ,,',
      ),
    );

    expect(screen.getByText(/Dec 5 – Dec 8/)).toBeInTheDocument();
    expect(screen.getByText(/Balance on Dec 7: \$838\.75/)).toBeInTheDocument();
    expect(screen.getByText('1 transfer between your accounts is left out.')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: '1 in the bank, not in the app' })).getByText(
        'Grocery Mart',
      ),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: '1 possible match' })).getByText(
        /Phone.*not marked paid/,
      ),
    ).toBeInTheDocument();
    expect(
      within(
        screen.getByRole('region', { name: '1 counted in the app, not in the bank yet' }),
      ).getByText('Hardware Store'),
    ).toBeInTheDocument();
    expect(screen.getByText('2 matched')).toBeInTheDocument();
  });

  it('matches a split purchase by its total', async () => {
    usePurchasesStore.setState({
      byId: {
        food: purchase('food', { date: '2026-12-07', amountCents: 4000, splitId: 'split' }),
        gift: purchase('gift', { date: '2026-12-07', amountCents: 2125, splitId: 'split' }),
      },
    });
    const { container } = render(<BankCheckPage />);
    await chooseFile(container, csv('DEBIT,12/07/2026,GROCERY MART,-61.25,DEBIT_CARD,838.75,,'));
    expect(screen.getByText('1 matched')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /not in the app/ })).not.toBeInTheDocument();
  });

  it('adds a bank-only charge as a purchase, filled in from the bank', async () => {
    const { container } = render(<BankCheckPage />);
    await chooseFile(container, csv('DEBIT,12/07/2026,GROCERY MART,-61.25,DEBIT_CARD,838.75,,'));
    await userEvent.click(screen.getByRole('button', { name: 'Add Grocery Mart as a purchase' }));
    const dialog = screen.getByRole('dialog', { name: 'Log a purchase' });
    expect(within(dialog).getByLabelText('Amount')).toHaveValue('61.25');
    expect(within(dialog).getByRole('combobox', { name: 'Where (optional)' })).toHaveValue(
      'Grocery Mart',
    );
  });

  it('reviews and updates a rounded Walmart purchase instead of creating a duplicate', async () => {
    const original = purchase('walmart', {
      merchant: 'Walmart',
      amountCents: 16000,
      date: '2026-12-06',
      note: 'Weekly groceries',
    });
    usePurchasesStore.setState({ byId: { walmart: original } });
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
    const database = getDatabase();
    await database.purchases.clear();
    await database.outbox.clear();
    await database.purchases.put(original);

    const { container } = render(<BankCheckPage />);
    await chooseFile(
      container,
      csv('DEBIT,12/07/2026,Walmart00000000000000 800-555-0100 AR 12/08,-160.36,DEBIT_CARD,,,'),
    );
    const possible = screen.getByRole('region', { name: '1 possible match' });
    expect(within(possible).getByText('Walmart AR')).toBeInTheDocument();
    expect(within(possible).getByText(/Dec 6.*\$160\.00/)).toBeInTheDocument();
    expect(within(possible).getByText(/\$0\.36 more/)).toBeInTheDocument();
    expect(within(possible).getByText('$160.36')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: /not in the app/ })).not.toBeInTheDocument();

    await userEvent.click(within(possible).getByRole('button', { name: 'Review Walmart match' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit purchase' });
    expect(within(dialog).getByLabelText('Amount')).toHaveValue('160.36');
    expect(usePurchasesStore.getState().byId.walmart).toEqual(original);
    expect(await database.outbox.count()).toBe(0);

    await userEvent.click(within(dialog).getByRole('button', { name: 'Save purchase' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText('1 matched')).toBeInTheDocument();
    expect(await database.purchases.toArray()).toEqual([
      expect.objectContaining({
        id: 'walmart',
        merchant: 'Walmart',
        amountCents: 16036,
        date: '2026-12-06',
        note: 'Weekly groceries',
      }),
    ]);
    expect(await database.outbox.count()).toBe(1);
  });

  it('can add a separate purchase when a suggested match is not the same charge', async () => {
    usePurchasesStore.setState({
      byId: { walmart: purchase('walmart', { merchant: 'Walmart', amountCents: 16000 }) },
    });
    const { container } = render(<BankCheckPage />);
    await chooseFile(container, csv('DEBIT,12/07/2026,WALMART,-160.36,DEBIT_CARD,,,'));
    await userEvent.click(
      screen.getByRole('button', { name: 'Add Walmart as a separate purchase' }),
    );
    const dialog = screen.getByRole('dialog', { name: 'Log a purchase' });
    expect(within(dialog).getByLabelText('Amount')).toHaveValue('160.36');
    expect(usePurchasesStore.getState().byId.walmart?.amountCents).toBe(16000);
  });

  it('marks a possible bill paid with the bank amount', async () => {
    const { container } = render(<BankCheckPage />);
    await chooseFile(container, csv('DEBIT,12/06/2026,PHONE CO PMT,-81.25,ACH_DEBIT, ,,'));
    await userEvent.click(screen.getByRole('button', { name: 'Mark Phone paid' }));
    const dialog = screen.getByRole('dialog', { name: 'Phone' });
    expect(within(dialog).getByRole('switch', { name: 'Paid' })).toBeChecked();
    expect(within(dialog).getByRole('textbox', { name: 'Amount paid' })).toHaveValue('81.25');
  });

  it('marks possible income received with the bank amount', async () => {
    useIncomeEntriesStore.setState({ byId: { pay: income('pay', { isReceived: false }) } });
    const { container } = render(<BankCheckPage />);
    await chooseFile(container, csv('CREDIT,12/05/2026,ACME PAYROLL,2487.12,ACH_CREDIT, ,,'));
    await userEvent.click(screen.getByRole('button', { name: 'Mark Paycheck received' }));
    const dialog = screen.getByRole('dialog', { name: 'Paycheck' });
    expect(within(dialog).getByRole('switch', { name: 'Received' })).toBeChecked();
    expect(within(dialog).getByRole('textbox', { name: 'Amount received' })).toHaveValue(
      '2,487.12',
    );
  });

  it('says when a credit card file is chosen', async () => {
    const { container } = render(<BankCheckPage />);
    await chooseFile(
      container,
      'Transaction Date,Post Date,Description,Category,Type,Amount,Memo\n12/01/2026,12/02/2026,STORE,Shopping,Sale,-5.00,',
    );
    expect(screen.getByRole('alert')).toHaveTextContent(/credit card file/);
  });

  it('says when the file can’t be read', async () => {
    const { container } = render(<BankCheckPage />);
    await chooseFile(container, 'hello');
    expect(screen.getByRole('alert')).toHaveTextContent(/couldn’t read this file/);
  });
});
