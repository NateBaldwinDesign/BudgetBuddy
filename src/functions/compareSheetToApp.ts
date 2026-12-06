import type { BillOccurrence } from '../data/schemas';
import { formatMoney } from './formatMoney';
import { formatShortDate } from './formatShortDate';
import type { SheetBillRow } from './parseSheetCheckRows';

type AppBill = Pick<
  BillOccurrence,
  | 'id'
  | 'itemId'
  | 'name'
  | 'dueDate'
  | 'plannedAmountCents'
  | 'actualAmountCents'
  | 'isPaid'
  | 'deleted'
>;

export interface SheetDifference {
  field: 'Amount' | 'Due date' | 'Paid' | 'Auto-pay';
  sheet: string;
  app: string;
}

export interface SheetPair<Bill> {
  sheet: SheetBillRow;
  app: Bill;
  differences: SheetDifference[];
}

export interface SheetComparison<Bill> {
  matches: SheetPair<Bill>[];
  different: SheetPair<Bill>[];
  onlyInSheet: SheetBillRow[];
  onlyInApp: Bill[];
}

const normalize = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');
const yesNo = (value: boolean) => (value ? 'Yes' : 'No');

function listDifferences(sheet: SheetBillRow, app: AppBill, isAutoPay: boolean): SheetDifference[] {
  const amountCents = app.actualAmountCents ?? app.plannedAmountCents;
  const differences: SheetDifference[] = [];
  if (sheet.amountCents !== amountCents)
    differences.push({
      field: 'Amount',
      sheet: formatMoney(sheet.amountCents),
      app: formatMoney(amountCents),
    });
  if (sheet.dueDate !== app.dueDate)
    differences.push({
      field: 'Due date',
      sheet: formatShortDate(sheet.dueDate),
      app: formatShortDate(app.dueDate),
    });
  if (sheet.isPaid !== app.isPaid)
    differences.push({ field: 'Paid', sheet: yesNo(sheet.isPaid), app: yesNo(app.isPaid) });
  if (sheet.autoPay !== isAutoPay)
    differences.push({ field: 'Auto-pay', sheet: yesNo(sheet.autoPay), app: yesNo(isAutoPay) });
  return differences;
}

/**
 * Pairs rows from our hand-kept sheet with the app's bills (same name and due date first,
 * then same name, then one name containing the other) and lists what's different.
 */
export function compareSheetToApp<Bill extends AppBill>({
  sheetRows,
  occurrences,
  autoPayItemIds,
}: {
  sheetRows: readonly SheetBillRow[];
  occurrences: readonly Bill[];
  autoPayItemIds: ReadonlySet<string>;
}): SheetComparison<Bill> {
  const unpaired = occurrences.filter((occurrence) => !occurrence.deleted);
  const pairs = new Map<SheetBillRow, Bill>();
  const rules: ((sheet: SheetBillRow, app: Bill) => boolean)[] = [
    (sheet, app) =>
      normalize(sheet.company) === normalize(app.name) && sheet.dueDate === app.dueDate,
    (sheet, app) => normalize(sheet.company) === normalize(app.name),
    (sheet, app) => {
      const [a, b] = [normalize(sheet.company), normalize(app.name)];
      return Math.min(a.length, b.length) >= 3 && (a.includes(b) || b.includes(a));
    },
  ];
  for (const rule of rules) {
    for (const sheet of sheetRows) {
      if (pairs.has(sheet)) continue;
      const index = unpaired.findIndex((app) => rule(sheet, app));
      const [app] = index === -1 ? [] : unpaired.splice(index, 1);
      if (app) pairs.set(sheet, app);
    }
  }
  const result: SheetComparison<Bill> = {
    matches: [],
    different: [],
    onlyInSheet: [],
    onlyInApp: unpaired,
  };
  for (const sheet of sheetRows) {
    const app = pairs.get(sheet);
    if (!app) {
      result.onlyInSheet.push(sheet);
      continue;
    }
    const differences = listDifferences(sheet, app, autoPayItemIds.has(app.itemId));
    (differences.length === 0 ? result.matches : result.different).push({
      sheet,
      app,
      differences,
    });
  }
  return result;
}
