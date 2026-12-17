import { createId } from '../../functions/createId';
import type { BudgetDatabase } from '../storage/database';
import { saveEntity } from '../storage/saveEntity';
import { createBudgetSpreadsheet } from './createBudgetSpreadsheet';
import type { SheetsClient } from './SheetsClient';

export interface NewBudgetDetails {
  /** "YYYY-MM-DD" of the next payday; every pay period is counted from it. */
  nextPayday: string;
  paycheckCents: number;
}

/** First-run setup: creates the spreadsheet, the defaults, and the biweekly paycheck. Returns the spreadsheet ID. */
export async function setUpNewBudget(
  { nextPayday, paycheckCents }: NewBudgetDetails,
  options: { client: SheetsClient; database: BudgetDatabase; userEmail: string; now?: Date },
): Promise<string> {
  const spreadsheetId = await createBudgetSpreadsheet(options);
  const saveOptions = {
    database: options.database,
    userEmail: options.userEmail,
    now: options.now,
  };
  await saveEntity('settings', { id: 'anchorPayday', value: nextPayday }, saveOptions);
  await saveEntity('settings', { id: 'budgetStartDate', value: nextPayday }, saveOptions);
  await saveEntity(
    'incomeSources',
    {
      id: createId(),
      name: 'Paycheck',
      source: 'paycheck',
      amountCents: paycheckCents,
      schedule: { kind: 'interval', every: 2, unit: 'week', startDate: nextPayday },
    },
    saveOptions,
  );
  return spreadsheetId;
}
