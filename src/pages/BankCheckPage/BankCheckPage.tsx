import { useMemo, useState, type ReactNode } from 'react';
import { Link } from 'wouter';
import { FileDropField } from '../../components/FileDropField';
import { ListRow } from '../../components/ListRow';
import { useBillOccurrences, useIncomeEntries, usePurchases } from '../../data/stores/entityStores';
import { formatMoney } from '../../functions/formatMoney';
import { formatDateRange, formatShortDate } from '../../functions/formatShortDate';
import { matchBankToApp, type AppItem } from '../../functions/matchBankToApp';
import {
  parseChaseCheckingCsv,
  type BankFile,
  type BankRow,
} from '../../functions/parseChaseCheckingCsv';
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

  const handleFiles = async ([file]: File[]) => {
    if (file) setBankFile(parseChaseCheckingCsv(await file.text()));
  };

  const bankRows = useMemo(() => bankFile?.rows.filter((row) => !row.isTransfer) ?? [], [bankFile]);
  const result = useMemo(
    () => matchBankToApp({ bankRows, purchases, bills, incomeEntries }),
    [bankRows, purchases, bills, incomeEntries],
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
                const detail =
                  reason === 'amountDiffers'
                    ? `${POSSIBLE_REASONS[reason]}: app ${formatMoney(amountCents)}`
                    : POSSIBLE_REASONS[reason];
                return (
                  <ListRow
                    key={app.item.id}
                    title={bank.description || 'Bank item'}
                    subtitle={`${formatShortDate(bank.date)} · Looks like ${name} — ${detail}`}
                    end={formatMoney(Math.abs(bank.amountCents))}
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
    </>
  );
}

export default BankCheckPage;
