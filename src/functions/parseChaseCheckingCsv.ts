import { parseCsvRows } from './parseCsvRows';
import { parseMoneyInput } from './parseMoneyInput';
import { isPlainDate, type PlainDate } from './plainDate';

/** One posted transaction from a Chase checking "Download account activity" file. */
export interface BankRow {
  date: PlainDate;
  /** Cleaned of IDs and account-like numbers, so it's safe to save as a merchant. */
  description: string;
  /** Above zero = money in, below zero = money out. */
  amountCents: number;
  type: string;
  /** Moving money between our own accounts, which isn't spending. */
  isTransfer: boolean;
  balanceCents: number | null;
}

export interface BankFile {
  format: 'checking' | 'creditCard' | 'unknown';
  rows: BankRow[];
  problems: string[];
  latestBalance: { date: PlainDate; cents: number } | null;
}

const TRANSFER_TYPES = new Set(['ACCT_XFER']);
const REFERENCE_MARKERS = /\s(?:WEB ID|PPD ID|REF|IID|TRN|INFO|transaction#):.*$/i;

function toTitleWord(word: string, isLast: boolean): string {
  // A two-letter code at the end is usually a state ("Denver CO").
  if (isLast && /^[A-Z]{2}$/.test(word)) return word;
  return word.replace(
    /[A-Za-z]+/g,
    (letters) => letters.charAt(0).toUpperCase() + letters.slice(1).toLowerCase(),
  );
}

/** Turns a raw bank description into a short, readable name with no reference or account numbers. */
export function cleanBankDescription(raw: string): string {
  const sender = /FROM:\s*(.+?)\s+REF:/i.exec(raw)?.[1];
  const text = (sender ?? raw)
    .replace(REFERENCE_MARKERS, '')
    .replace(/^POS (?:DEBIT|CREDIT)\s+/i, '')
    .replace(/\bending in\b/gi, '');
  return text
    .split(/\s+/)
    .map((word) => word.replace(/([a-z])[#*-]?\d{3,}$/i, '$1'))
    .filter((word) => word !== '' && (word.match(/\d/g)?.length ?? 0) < 3)
    .map((word, index, words) => toTitleWord(word, index === words.length - 1))
    .join(' ');
}

function readSlashDate(text: string): PlainDate | null {
  const match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(text);
  if (!match) return null;
  const [, month = '', day = '', year = ''] = match;
  const date = `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`;
  return isPlainDate(date) ? date : null;
}

function readSignedCents(text: string): number | null {
  const isNegative = text.trim().startsWith('-');
  const cents = parseMoneyInput(text.replace('-', ''));
  if (cents === null) return null;
  return isNegative ? -cents : cents;
}

/** Reads a Chase checking activity CSV by its header names. Nothing here is stored. */
export function parseChaseCheckingCsv(text: string): BankFile {
  const [header = [], ...lines] = parseCsvRows(text.trim());
  const column = (name: string) => header.indexOf(name);
  const empty = { rows: [], problems: [], latestBalance: null };
  if (column('Transaction Date') >= 0 && column('Post Date') >= 0) {
    return { format: 'creditCard', ...empty };
  }
  const [dateColumn, descriptionColumn, amountColumn, typeColumn, balanceColumn] = [
    'Posting Date',
    'Description',
    'Amount',
    'Type',
    'Balance',
  ].map(column);
  if (
    [dateColumn, descriptionColumn, amountColumn].some((index) => index === undefined || index < 0)
  ) {
    return { format: 'unknown', ...empty };
  }

  const rows: BankRow[] = [];
  const problems: string[] = [];
  let latestBalance: BankFile['latestBalance'] = null;
  for (const cells of lines) {
    if (cells.every((cell) => cell === '')) continue;
    const cell = (index: number | undefined) =>
      index === undefined || index < 0 ? '' : (cells[index] ?? '');
    const date = readSlashDate(cell(dateColumn));
    const amountCents = readSignedCents(cell(amountColumn));
    if (!date || amountCents === null) {
      problems.push(cells.filter(Boolean).join(' '));
      continue;
    }
    const type = cell(typeColumn);
    const balanceText = cell(balanceColumn);
    const balanceCents = balanceText === '' ? null : readSignedCents(balanceText);
    rows.push({
      date,
      description: cleanBankDescription(cell(descriptionColumn)),
      amountCents,
      type,
      isTransfer: TRANSFER_TYPES.has(type),
      balanceCents,
    });
    if (balanceCents !== null && (!latestBalance || date > latestBalance.date)) {
      latestBalance = { date, cents: balanceCents };
    }
  }
  return { format: 'checking', rows, problems, latestBalance };
}
