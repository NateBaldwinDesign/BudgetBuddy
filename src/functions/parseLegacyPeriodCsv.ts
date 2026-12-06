import { parseCsvRows } from './parseCsvRows';
import { parseMoneyInput } from './parseMoneyInput';
import { fromPlainDate, type PlainDate } from './plainDate';

export interface LegacyBillRow {
  date: PlainDate;
  autoPay: boolean;
  amountCents: number;
  company: string;
  categoryName: string;
  isPaid: boolean;
}

export interface LegacyPlannedRow {
  name: string;
  categoryName: string;
  amountCents: number;
  isPaid: boolean;
}

export interface LegacyPeriod {
  title: string;
  /** The paycheck date from the title (e.g. "November 20 Paycheck"), or null if it has none. */
  payday: PlainDate | null;
  bills: LegacyBillRow[];
  limits: { categoryName: string; amountCents: number }[];
  planned: LegacyPlannedRow[];
  locations: { nickname: string; balanceCents: number }[];
  warnings: string[];
}

/** Section headings in the old sheet that don't match a category name exactly. */
const SECTION_NAMES: Record<string, string> = { GASOLINE: 'Gas' };
const IGNORED_HEADINGS = new Set(['what has been spent', 'monies']);
const DEFAULT_CATEGORY = 'Misc';

type Mode = 'none' | 'bills' | 'limit' | 'planned' | 'locations';

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const PAID_MARKS = new Set(['true', 'yes', 'y', '✔️', '✔', '☑️', '☑', '✅', 'x']);
/** True for a ticked cell: TRUE, yes, x, or a checkmark. */
export const isPaidCell = (text: string) => PAID_MARKS.has(text.trim().toLowerCase());

const toSentenceCase = (text: string) => text.charAt(0) + text.slice(1).toLowerCase();

/** Picks the year that puts month/day closest to today (old tabs have no year). */
function closestDate(month: number, day: number, today: PlainDate): PlainDate {
  const year = Number(today.slice(0, 4));
  const pad = (value: number) => String(value).padStart(2, '0');
  const target = fromPlainDate(today).getTime();
  return [year - 1, year, year + 1]
    .map((candidate) => `${candidate}-${pad(month)}-${pad(day)}`)
    .reduce((best, date) =>
      Math.abs(fromPlainDate(date).getTime() - target) <
      Math.abs(fromPlainDate(best).getTime() - target)
        ? date
        : best,
    );
}

/** "12/10" or "12/10/2026" → the closest such date to today. */
export function readMonthDay(text: string, today: PlainDate): PlainDate | null {
  const match = /^(\d{1,2})\/(\d{1,2})(?:\/\d{2,4})?$/.exec(text);
  if (!match) return null;
  const month = Number(match[1]);
  const day = Number(match[2]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return closestDate(month, day, today);
}

/** "November 20 Paycheck" or "Nov 6, 2026Paycheck" → the paycheck date. */
function readTitleDate(title: string, today: PlainDate): PlainDate | null {
  const match = /([a-z]{3,9})\.?\s+(\d{1,2})(?:,?\s*(\d{4}))?/i.exec(title);
  if (!match) return null;
  const month = MONTHS.indexOf((match[1] ?? '').slice(0, 3).toLowerCase()) + 1;
  const day = Number(match[2]);
  if (month === 0 || day < 1 || day > 31) return null;
  if (match[3]) {
    const pad = (value: number) => String(value).padStart(2, '0');
    return `${match[3]}-${pad(month)}-${pad(day)}`;
  }
  return closestDate(month, day, today);
}

/**
 * Reads one old pay-period tab (downloaded as CSV): the bill table, spending sections
 * (e.g. GROCERIES), MISC planned expenses, and the "Monies" list of where money is.
 */
export function parseLegacyPeriodCsv(text: string, today: PlainDate): LegacyPeriod {
  const period: LegacyPeriod = {
    title: '',
    payday: null,
    bills: [],
    limits: [],
    planned: [],
    locations: [],
    warnings: [],
  };
  let mode: Mode = 'none';
  let limitName = '';
  /** Undated rows in the bill table: everyday spending if "What has been spent" follows, else planned. */
  const undated: LegacyPlannedRow[] = [];
  const flushUndated = () => period.planned.push(...undated.splice(0));

  for (const cells of parseCsvRows(text)) {
    const [first = '', second = '', amountText = '', company = '', category = '', paid = ''] =
      cells;
    if (cells.every((cell) => !cell)) continue;
    if (first === 'Due Date') {
      mode = 'bills';
      continue;
    }
    if (first.toLowerCase() === 'amount' && second.toLowerCase().startsWith('where')) {
      mode = 'locations';
      continue;
    }
    if (!first) continue;
    const isHeading = cells.slice(1).every((cell) => !cell);
    if (isHeading) {
      if (first.toLowerCase() === 'what has been spent') {
        const spending = undated.pop();
        flushUndated();
        if (spending) {
          const name = /^mult/i.test(spending.name)
            ? toSentenceCase(spending.categoryName.trim())
            : spending.name;
          period.limits.push({ categoryName: name, amountCents: spending.amountCents });
        }
        continue;
      }
      flushUndated();
      if (IGNORED_HEADINGS.has(first.toLowerCase())) {
        if (first.toLowerCase() === 'monies') mode = 'none';
        continue;
      }
      if (first === 'MISC') {
        mode = 'planned';
      } else if (first === first.toUpperCase()) {
        mode = 'limit';
        limitName = SECTION_NAMES[first] ?? toSentenceCase(first);
      } else if (!period.title) {
        period.title = first;
        period.payday = readTitleDate(first, today);
      }
      continue;
    }

    if (mode === 'locations') {
      const balanceCents = parseMoneyInput(first);
      if (balanceCents !== null && second && second.toLowerCase() !== 'total') {
        period.locations.push({ nickname: second, balanceCents });
      }
      continue;
    }

    const amountCents = parseMoneyInput(amountText);
    if (mode === 'bills' && /^no date$/i.test(first) && amountCents !== null) {
      undated.push({
        name: company || 'Planned expense',
        categoryName: category.trim() || DEFAULT_CATEGORY,
        amountCents,
        isPaid: isPaidCell(paid),
      });
    } else if (mode === 'bills') {
      const name = company || 'Unnamed bill';
      const date = readMonthDay(first, today);
      if (amountCents === null) period.warnings.push(`Skipped “${name}”: no amount`);
      else if (!date) period.warnings.push(`Skipped “${name}”: couldn’t read the date “${first}”`);
      else {
        period.bills.push({
          date,
          autoPay: second.toUpperCase().startsWith('Y'),
          amountCents,
          company: name,
          categoryName: category || DEFAULT_CATEGORY,
          isPaid: isPaidCell(paid),
        });
      }
    } else if (mode === 'limit' && amountCents !== null) {
      const existing = period.limits.find((limit) => limit.categoryName === limitName);
      if (existing) existing.amountCents += amountCents;
      else period.limits.push({ categoryName: limitName, amountCents });
    } else if (mode === 'planned' && amountCents !== null) {
      period.planned.push({
        name: company || 'Planned expense',
        categoryName: category || DEFAULT_CATEGORY,
        amountCents,
        isPaid: isPaidCell(paid),
      });
    }
  }

  flushUndated();
  const foundNothing =
    period.bills.length + period.limits.length + period.planned.length + period.locations.length ===
    0;
  if (foundNothing && period.warnings.length === 0) {
    period.warnings.push('This doesn’t look like a pay-period tab');
  }
  return period;
}
