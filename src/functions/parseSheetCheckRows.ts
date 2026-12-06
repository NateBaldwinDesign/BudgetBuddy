import { parseCsvRows } from './parseCsvRows';
import { isPaidCell, readMonthDay } from './parseLegacyPeriodCsv';
import { parseMoneyInput } from './parseMoneyInput';
import type { PlainDate } from './plainDate';

/** One bill row from our hand-kept sheet: Due Date, Auto Pay, Amount, Company, Category, Paid. */
export interface SheetBillRow {
  dueDate: PlainDate;
  autoPay: boolean;
  amountCents: number;
  company: string;
  categoryName: string;
  isPaid: boolean;
}

/**
 * Reads bill rows copied from the sheet (tab-separated) or a CSV. Rows without a company
 * (like totals) are skipped; rows we can't read are listed as problems.
 */
export function parseSheetCheckRows(
  text: string,
  today: PlainDate,
): { rows: SheetBillRow[]; problems: string[] } {
  const rows: SheetBillRow[] = [];
  const problems: string[] = [];
  for (const cells of parseCsvRows(text, text.includes('\t') ? '\t' : ',')) {
    const [
      dateText = '',
      autoPayText = '',
      amountText = '',
      company = '',
      category = '',
      paid = '',
    ] = cells;
    if (!company || dateText.toLowerCase() === 'due date') continue;
    const dueDate = readMonthDay(dateText, today);
    const amountCents = parseMoneyInput(amountText);
    if (!dueDate || amountCents === null) {
      problems.push(cells.filter(Boolean).join(' '));
      continue;
    }
    rows.push({
      dueDate,
      autoPay: isPaidCell(autoPayText),
      amountCents,
      company,
      categoryName: category,
      isPaid: isPaidCell(paid),
    });
  }
  return { rows, problems };
}
