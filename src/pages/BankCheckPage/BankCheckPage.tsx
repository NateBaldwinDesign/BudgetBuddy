import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'wouter';
import { Button } from '../../components/Button';
import { FileDropField } from '../../components/FileDropField';
import { ListRow } from '../../components/ListRow';
import { useBillOccurrences, useIncomeEntries, usePurchases } from '../../data/stores/entityStores';
import { saveOccurrenceDetails } from '../../data/stores/occurrenceActions';
import { usePeriodChoice } from '../../data/stores/usePeriodChoice';
import { formatMoney } from '../../functions/formatMoney';
import { formatDateRange, formatShortDate } from '../../functions/formatShortDate';
import { groupSplitPurchases } from '../../functions/groupSplitPurchases';
import { matchBankToApp, type AppItem } from '../../functions/matchBankToApp';
import {
  parseChaseCheckingCsv,
  type BankFile,
  type BankRow,
} from '../../functions/parseChaseCheckingCsv';
import { todayPlainDate } from '../../functions/plainDate';
import { IncomePaymentSheet } from '../../views/IncomePaymentSheet';
import { OccurrenceDetailSheet } from '../../views/OccurrenceDetailSheet';
import { PurchaseSheet } from '../../views/PurchaseSheet';
import './BankCheckPage.css';

const count = (total: number, one: string, many: string) => `${total} ${total === 1 ? one : many}`;

const FILE_ERRORS: Record<Exclude<BankFile['format'], 'checking'>, string> = {
  creditCard: 'This looks like a credit card file. For now, only checking account files work.',
  unknown:
    'We couldn’t read this file. Choose the Spreadsheet (CSV) file from Chase’s Download account activity.',
};

function ResultGroup({
  id,
  title,
  description,
  children,
}: {
  id: string;
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="bank-check-page__group" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {description && <p className="bank-check-page__note">{description}</p>}
      <ul className="bank-check-page__list">{children}</ul>
    </section>
  );
}

function describeBankRow(row: BankRow): string {
  return `${formatShortDate(row.date)} · ${row.amountCents < 0 ? 'Money out' : 'Money in'}`;
}

function describeAppItem(app: AppItem): { name: string; detail: string; amountCents: number } {
  switch (app.kind) {
    case 'purchase':
      return {
        name: app.item.merchant || app.item.note || 'Purchase',
        detail: `Bought ${formatShortDate(app.item.date)}`,
        amountCents: app.item.amountCents,
      };
    case 'bill':
      return {
        name: app.item.name,
        detail: `Paid ${formatShortDate(app.item.paidDate ?? app.item.dueDate)}`,
        amountCents: app.item.actualAmountCents ?? app.item.plannedAmountCents,
      };
    case 'income':
      return {
        name: app.item.name,
        detail: `Received ${formatShortDate(app.item.date)}`,
        amountCents: app.item.actualCents ?? app.item.expectedCents,
      };
  }
}

/** What a button on a bank row opened, filled in from that row. */
type BankAction =
  | { kind: 'purchase'; row: BankRow }
  | { kind: 'reviewPurchase'; row: BankRow; id: string }
  | { kind: 'bill'; row: BankRow; id: string }
  | { kind: 'income'; row: BankRow; id: string };

const POSSIBLE_REASONS = {
  notMarkedPaid: 'not marked paid',
  notMarkedReceived: 'not marked received',
  amountDiffers: 'amount differs',
} as const;

/** Compares a downloaded Chase checking file with the app. Read-only; the file is never saved. */
export function BankCheckPage() {
  const purchases = usePurchases();
  const bills = useBillOccurrences();
  const incomeEntries = useIncomeEntries();
  const [bankFile, setBankFile] = useState<BankFile | null>(null);
  const [action, setAction] = useState<BankAction | null>(null);
  const today = todayPlainDate();
  const { periods } = usePeriodChoice(today);
  const closeAction = () => setAction(null);

  const handleFiles = async ([file]: File[]) => {
    if (file) setBankFile(parseChaseCheckingCsv(await file.text()));
  };

  const bankRows = useMemo(() => bankFile?.rows.filter((row) => !row.isTransfer) ?? [], [bankFile]);
  // The bank sees one charge for a split purchase, so compare its total.
  const wholePurchases = useMemo(
    () =>
      groupSplitPurchases(purchases).map(({ purchase, totalCents }) => ({
        ...purchase,
        amountCents: totalCents,
      })),
    [purchases],
  );
  const result = useMemo(
    () => matchBankToApp({ bankRows, purchases: wholePurchases, bills, incomeEntries }),
    [bankRows, wholePurchases, bills, incomeEntries],
  );
  const dates = bankFile?.rows.map((row) => row.date).sort() ?? [];
  const firstDate = dates[0];
  const lastDate = dates.at(-1);
  const transferCount = bankFile?.rows.filter((row) => row.isTransfer).length ?? 0;
  const errorMessage =
    bankFile && bankFile.format !== 'checking'
      ? FILE_ERRORS[bankFile.format]
      : bankFile && bankFile.rows.length === 0 && bankFile.problems.length === 0
        ? 'This file has no transactions in it.'
        : undefined;
  const hasResults = bankFile?.format === 'checking' && bankFile.rows.length > 0;

  return (
    <>
      <Link href="/more">← More</Link>
      <h1>Check against the bank</h1>
      <p>
        See what’s in the bank but not in the app, and what we’ve counted that hasn’t reached the
        bank yet. The file stays on this device and isn’t saved.
      </p>
      {!hasResults && (
        <ol className="bank-check-page__steps">
          <li>On chase.com (on a computer), open your checking account.</li>
          <li>Above the list of transactions, choose the download arrow.</li>
          <li>Pick Download account activity, Spreadsheet (CSV), and a date range.</li>
          <li>Choose that file here.</li>
        </ol>
      )}
      <div className="bank-check-page__input">
        <FileDropField
          label="Chase checking file"
          description="The CSV file you downloaded from Chase."
          acceptedFileTypes={['.csv', 'text/csv']}
          allowsMultiple={false}
          onFiles={(files) => void handleFiles(files)}
          errorMessage={errorMessage}
        />
      </div>
      {hasResults && firstDate && lastDate && (
        <div className="bank-check-page__results">
          <div className="bank-check-page__summary">
            <p>
              Bank file covers {formatDateRange(firstDate, lastDate)}
              {bankFile.latestBalance &&
                ` · Balance on ${formatShortDate(bankFile.latestBalance.date)}: ${formatMoney(bankFile.latestBalance.cents)}`}
            </p>
            {transferCount > 0 && (
              <p className="bank-check-page__note">
                {transferCount === 1
                  ? '1 transfer between your accounts is left out.'
                  : `${transferCount} transfers between your accounts are left out.`}
              </p>
            )}
          </div>
          {bankFile.problems.length > 0 && (
            <div className="bank-check-page__note" role="status">
              <p>We couldn’t read these rows, so they’re left out:</p>
              <ul>
                {bankFile.problems.map((problem, index) => (
                  <li key={index}>{problem}</li>
                ))}
              </ul>
            </div>
          )}
          {result.onlyInBank.length > 0 && (
            <ResultGroup
              id="bank-only-heading"
              title={count(
                result.onlyInBank.length,
                'in the bank, not in the app',
                'in the bank, not in the app',
              )}
            >
              {result.onlyInBank.map((row, index) => (
                <ListRow
                  key={`${row.date}-${index}`}
                  title={row.description || 'Bank item'}
                  subtitle={describeBankRow(row)}
                  end={formatMoney(Math.abs(row.amountCents))}
                  trailing={
                    row.amountCents < 0 && (
                      <Button
                        aria-label={`Add ${row.description || 'this charge'} as a purchase`}
                        onPress={() => setAction({ kind: 'purchase', row })}
                      >
                        Add purchase
                      </Button>
                    )
                  }
                />
              ))}
            </ResultGroup>
          )}
          {result.possible.length > 0 && (
            <ResultGroup
              id="possible-heading"
              title={count(result.possible.length, 'possible match', 'possible matches')}
            >
              {result.possible.map(({ bank, app, reason }) => {
                const { name, amountCents } = describeAppItem(app);
                const differenceCents = Math.abs(bank.amountCents) - amountCents;
                const detail =
                  reason === 'amountDiffers'
                    ? `${POSSIBLE_REASONS[reason]}: app ${formatMoney(amountCents)}`
                    : POSSIBLE_REASONS[reason];
                return (
                  <ListRow
                    key={app.item.id}
                    className={
                      app.kind === 'purchase' ? 'bank-check-page__purchase-match' : undefined
                    }
                    title={bank.description || 'Bank item'}
                    subtitle={
                      app.kind === 'purchase' ? (
                        <span className="bank-check-page__comparison">
                          <span>
                            App: {name} · {formatShortDate(app.item.date)} ·{' '}
                            {formatMoney(amountCents)}
                          </span>
                          <span>
                            Bank posted {formatShortDate(bank.date)} ·{' '}
                            {formatMoney(Math.abs(differenceCents))}{' '}
                            {differenceCents > 0 ? 'more' : 'less'}
                          </span>
                        </span>
                      ) : (
                        `${formatShortDate(bank.date)} · Looks like ${name} — ${detail}`
                      )
                    }
                    end={formatMoney(Math.abs(bank.amountCents))}
                    trailing={renderPossibleButton(app, bank, name, setAction)}
                  />
                );
              })}
            </ResultGroup>
          )}
          {result.notInBankYet.length > 0 && (
            <ResultGroup
              id="app-only-heading"
              title={count(
                result.notInBankYet.length,
                'counted in the app, not in the bank yet',
                'counted in the app, not in the bank yet',
              )}
              description="These are often still pending. Charges usually show up in 1–3 days."
            >
              {result.notInBankYet.map((app) => {
                const { name, detail, amountCents } = describeAppItem(app);
                return (
                  <ListRow
                    key={app.item.id}
                    title={name}
                    subtitle={detail}
                    end={formatMoney(amountCents)}
                  />
                );
              })}
            </ResultGroup>
          )}
          {result.matched.length > 0 && (
            <details className="bank-check-page__matched">
              <summary>{count(result.matched.length, 'matched', 'matched')}</summary>
              <ul className="bank-check-page__list">
                {result.matched.map(({ bank, app }) => (
                  <ListRow
                    key={app.item.id}
                    title={bank.description || 'Bank item'}
                    subtitle={`${formatShortDate(bank.date)} · ${describeAppItem(app).name}`}
                    end={formatMoney(Math.abs(bank.amountCents))}
                  />
                ))}
              </ul>
            </details>
          )}
        </div>
      )}
      <PurchaseSheet
        isOpen={action?.kind === 'purchase' || action?.kind === 'reviewPurchase'}
        purchase={
          (action?.kind === 'reviewPurchase' &&
            purchases.find((purchase) => purchase.id === action.id)) ||
          null
        }
        bankAmountCents={
          action?.kind === 'reviewPurchase' ? Math.abs(action.row.amountCents) : undefined
        }
        draft={
          action?.kind === 'purchase'
            ? {
                amountCents: Math.abs(action.row.amountCents),
                date: action.row.date,
                merchant: action.row.description,
              }
            : undefined
        }
        today={today}
        onClose={closeAction}
      />
      <OccurrenceDetailSheet
        occurrence={
          (action?.kind === 'bill' && bills.find((bill) => bill.id === action.id)) || null
        }
        periods={periods}
        today={today}
        isMarkingPaid
        initialPayment={
          action?.kind === 'bill'
            ? { amountCents: Math.abs(action.row.amountCents), paidDate: action.row.date }
            : undefined
        }
        onSave={(id, details) => saveOccurrenceDetails(id, details, today)}
        onClose={closeAction}
      />
      <IncomePaymentSheet
        entry={
          (action?.kind === 'income' && incomeEntries.find((entry) => entry.id === action.id)) ||
          null
        }
        receivedCents={action?.kind === 'income' ? action.row.amountCents : undefined}
        onClose={closeAction}
      />
    </>
  );
}

function renderPossibleButton(
  app: AppItem,
  row: BankRow,
  name: string,
  setAction: (action: BankAction) => void,
) {
  if (app.kind === 'purchase') {
    return (
      <div className="bank-check-page__match-actions">
        <Button
          aria-label={`Review ${name} match`}
          onPress={() => setAction({ kind: 'reviewPurchase', row, id: app.item.id })}
        >
          Review match
        </Button>
        <Button
          variant="quiet"
          aria-label={`Add ${row.description || 'this charge'} as a separate purchase`}
          onPress={() => setAction({ kind: 'purchase', row })}
        >
          Add separate purchase
        </Button>
      </div>
    );
  }
  if (app.kind === 'bill') {
    const label = app.item.isPaid ? 'Fix amount' : 'Mark paid';
    return (
      <Button
        aria-label={app.item.isPaid ? `Fix ${name} amount` : `Mark ${name} paid`}
        onPress={() => setAction({ kind: 'bill', row, id: app.item.id })}
      >
        {label}
      </Button>
    );
  }
  if (app.kind === 'income') {
    const label = app.item.isReceived ? 'Fix amount' : 'Mark received';
    return (
      <Button
        aria-label={app.item.isReceived ? `Fix ${name} amount` : `Mark ${name} received`}
        onPress={() => setAction({ kind: 'income', row, id: app.item.id })}
      >
        {label}
      </Button>
    );
  }
  return undefined;
}

export default BankCheckPage;
