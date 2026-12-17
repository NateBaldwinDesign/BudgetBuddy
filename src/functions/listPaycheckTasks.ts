import type { BillOccurrence, IncomeEntry } from '../data/schemas';
import type { PlainDate } from './plainDate';

export interface PaycheckTask {
  id: string;
  periodId: string;
  kind: 'bill' | 'income' | 'savings' | 'funding' | 'checkFunding';
  title: string;
  amountCents: number;
  date: PlainDate;
}

export interface PaycheckTaskSources {
  periodId: string;
  currentPeriodId: string | null;
  today: PlainDate;
  income: readonly Pick<
    IncomeEntry,
    'id' | 'periodId' | 'name' | 'date' | 'expectedCents' | 'actualCents' | 'isReceived' | 'deleted'
  >[];
  bills: readonly Pick<
    BillOccurrence,
    | 'id'
    | 'itemId'
    | 'periodId'
    | 'name'
    | 'dueDate'
    | 'plannedAmountCents'
    | 'actualAmountCents'
    | 'isPaid'
    | 'deleted'
  >[];
  savings: readonly { id: string; name: string; date: PlainDate; pendingCents: number }[];
  funding: readonly {
    id: string;
    periodId: string | null;
    name: string;
    source: string;
    amountCents: number;
    transferStatus?: 'planned' | 'transferred' | 'notNeeded' | 'untracked';
    transferredCents?: number;
    sourceKind?: string | null;
    spentCents?: number;
    deleted: boolean;
  }[];
  autoPayItemIds: ReadonlySet<string>;
}

/** Separate incoming money, outgoing money, and unknown statuses; never sum them together. */
export function listPaycheckTasks(sources: PaycheckTaskSources): PaycheckTask[] {
  const { periodId, currentPeriodId, today } = sources;
  const tasks: PaycheckTask[] = [];
  for (const bill of sources.bills) {
    if (
      bill.deleted ||
      bill.periodId !== periodId ||
      bill.isPaid ||
      sources.autoPayItemIds.has(bill.itemId) ||
      bill.dueDate > today
    )
      continue;
    tasks.push({
      id: bill.id,
      periodId,
      kind: 'bill',
      title: bill.name,
      date: bill.dueDate,
      amountCents: bill.actualAmountCents ?? bill.plannedAmountCents,
    });
  }
  for (const entry of sources.income) {
    const amountCents = entry.actualCents ?? entry.expectedCents;
    if (entry.deleted || entry.periodId !== periodId || entry.isReceived || amountCents <= 0)
      continue;
    tasks.push({
      id: entry.id,
      periodId,
      kind: 'income',
      title: entry.name,
      date: entry.date,
      amountCents,
    });
  }
  for (const line of sources.savings) {
    if (line.pendingCents > 0)
      tasks.push({
        id: line.id,
        periodId,
        kind: 'savings',
        title: line.name,
        date: line.date,
        amountCents: line.pendingCents,
      });
  }
  for (const row of sources.funding) {
    if (
      row.deleted ||
      row.periodId !== periodId ||
      row.source !== 'paycheck' ||
      row.sourceKind === 'linkedPlan' ||
      row.amountCents <= 0
    )
      continue;
    const status = row.transferStatus ?? 'untracked';
    const unspentCents = Math.max(row.amountCents - (row.spentCents ?? 0), 0);
    const amountCents = Math.max(unspentCents - (row.transferredCents ?? 0), 0);
    if (status === 'planned' && amountCents > 0) {
      tasks.push({
        id: row.id,
        periodId,
        kind: 'funding',
        title: row.name,
        date: today,
        amountCents,
      });
    } else if (status === 'untracked' && periodId === currentPeriodId && unspentCents > 0) {
      tasks.push({
        id: row.id,
        periodId,
        kind: 'checkFunding',
        title: row.name,
        date: today,
        amountCents: unspentCents,
      });
    }
  }
  return tasks;
}
