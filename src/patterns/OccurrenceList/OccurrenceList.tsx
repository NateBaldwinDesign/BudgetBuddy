import { useState } from 'react';
import type { ActionMenuItem } from '../../components/ActionMenu';
import { BillRow } from '../../components/BillRow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { toastQueue } from '../../components/Toast/toastQueue';
import type { BillOccurrence } from '../../data/schemas';
import {
  useAllowances,
  useBillsStore,
  useCategories,
  useDebtsStore,
} from '../../data/stores/entityStores';
import { useAutoPayItemIds } from '../../data/stores/useAutoPayItemIds';
import { useGraceDaysByItemId } from '../../data/stores/useGraceDaysByItemId';
import {
  markOccurrencePaid,
  markOccurrenceUnpaid,
  markPaidByPeriod,
  moveOccurrenceToPeriod,
  saveOccurrenceDetails,
} from '../../data/stores/occurrenceActions';
import { formatShortDate } from '../../functions/formatShortDate';
import { moveToAllowance } from '../../data/stores/spendingActions';
import { listMoveTargets, type MoveTarget } from '../../functions/listMoveTargets';
import type { PlainDate } from '../../functions/plainDate';
import { OccurrenceDetailSheet } from '../../views/OccurrenceDetailSheet';
import './OccurrenceList.css';

const amountOf = (occurrence: BillOccurrence) =>
  occurrence.actualAmountCents ?? occurrence.plannedAmountCents;

export interface PeriodRange {
  id: string;
  startDate: PlainDate;
  endDate: PlainDate;
}

export interface OccurrenceListProps {
  occurrences: readonly BillOccurrence[];
  /** All pay periods, so a moved bill can show which paycheck it lands in. */
  periods: readonly PeriodRange[];
  today: PlainDate;
  /**
   * Adds a "more" menu to each bill for moving it to the previous or next paycheck. When the
   * previous paycheck has ended, it offers "Paid by previous paycheck" instead.
   */
  canMove?: boolean;
  /**
   * The paycheck we're in now. Pass it when showing a paycheck that has ended, so unpaid
   * bills can be moved forward into it.
   */
  currentPeriod?: PeriodRange | null;
}

const MOVE_TOAST_TIMEOUT_MS = 5000;

async function moveToPeriod(occurrence: BillOccurrence, target: MoveTarget) {
  const problem = await moveOccurrenceToPeriod(occurrence.id, target.period.id);
  toastQueue.add(
    {
      message:
        problem ??
        `Moved ${occurrence.name} to the ${formatShortDate(target.period.startDate)} paycheck`,
    },
    { timeout: MOVE_TOAST_TIMEOUT_MS },
  );
}

async function moveToCurrent(occurrence: BillOccurrence, period: PeriodRange) {
  const problem = await moveOccurrenceToPeriod(occurrence.id, period.id);
  toastQueue.add(
    {
      message:
        problem ?? `Moved ${occurrence.name} to the ${formatShortDate(period.startDate)} paycheck`,
    },
    { timeout: MOVE_TOAST_TIMEOUT_MS },
  );
}

async function paidByPeriod(occurrence: BillOccurrence, target: MoveTarget) {
  const problem = await markPaidByPeriod(occurrence.id, target.period.id);
  toastQueue.add(
    {
      message:
        problem ??
        `Marked ${occurrence.name} paid by the ${formatShortDate(target.period.startDate)} paycheck`,
    },
    { timeout: MOVE_TOAST_TIMEOUT_MS },
  );
}

async function makeAllowance(
  occurrence: BillOccurrence,
  allowanceId: string | null,
  periods: readonly PeriodRange[],
) {
  const moved = await moveToAllowance(occurrence.id, allowanceId);
  const period = periods.find((row) => row.id === moved?.periodId);
  toastQueue.add(
    {
      message: moved
        ? `Moved ${occurrence.name} into the ${period ? `${formatShortDate(period.startDate)} paycheck’s` : 'paycheck’s'} allowance`
        : `Couldn’t move ${occurrence.name}. Please try again.`,
    },
    { timeout: MOVE_TOAST_TIMEOUT_MS },
  );
}

function allowanceAction(onPick: () => void): ActionMenuItem {
  return {
    id: 'make-allowance',
    label: 'Make it an allowance',
    description: 'It’s spending, not a bill',
    onAction: onPick,
  };
}

function moveActions(
  occurrence: BillOccurrence,
  graceDays: number,
  periods: readonly PeriodRange[],
  today: PlainDate,
): ActionMenuItem[] {
  const targets = listMoveTargets(occurrence, graceDays, periods);
  const previous = targets.previous;
  // Money from an ended paycheck is already spent, so the only useful choice is to record
  // that it paid this bill.
  const paidByPrevious: ActionMenuItem[] =
    previous && previous.period.endDate < today
      ? [
          {
            id: 'paid-by-previous',
            label: 'Paid by previous paycheck',
            description: `${formatShortDate(previous.period.startDate)} · Moves it there and marks it paid`,
            onAction: () => void paidByPeriod(occurrence, previous),
          },
        ]
      : [];
  const sides = [
    {
      id: 'previous',
      label: 'Move to previous paycheck',
      target: paidByPrevious.length > 0 ? null : previous,
    },
    { id: 'next', label: 'Move to next paycheck', target: targets.next },
  ];
  return paidByPrevious.concat(
    sides.flatMap(({ id, label, target }) => {
      if (!target) return [];
      const startLabel = formatShortDate(target.period.startDate);
      return [
        {
          id,
          label,
          description: occurrence.isPaid
            ? 'Unmark paid to move it'
            : target.isLate
              ? `${startLabel} · Would be paid late`
              : startLabel,
          isWarning: !occurrence.isPaid && target.isLate,
          isDisabled: occurrence.isPaid,
          onAction: () => void moveToPeriod(occurrence, target),
        },
      ];
    }),
  );
}

/** A list of bill and debt payments we can check off as paid or open for details. */
export function OccurrenceList({
  occurrences,
  periods,
  today,
  canMove = false,
  currentPeriod = null,
}: OccurrenceListProps) {
  const billsById = useBillsStore((state) => state.byId);
  const debtsById = useDebtsStore((state) => state.byId);
  const autoPayItemIds = useAutoPayItemIds();
  const categories = useCategories();
  const graceDaysByItemId = useGraceDaysByItemId();
  const [openId, setOpenId] = useState<string | null>(null);
  const [isMarkingPaid, setIsMarkingPaid] = useState(false);
  const allowances = useAllowances().filter(
    (allowance) => !allowance.archived && allowance.kind !== 'miniBudget',
  );
  const [pickingFor, setPickingFor] = useState<BillOccurrence | null>(null);
  const pickAllowance = (allowanceId: string | null) => {
    if (pickingFor) void makeAllowance(pickingFor, allowanceId, periods);
    setPickingFor(null);
  };

  const categoryName = (id: string) => categories.find((category) => category.id === id)?.name;
  const isEstimated = (occurrence: BillOccurrence) =>
    billsById[occurrence.itemId]?.amountKind === 'estimated' &&
    occurrence.actualAmountCents === null;
  const openOccurrence = occurrences.find((occurrence) => occurrence.id === openId) ?? null;

  const openDetails = (id: string, markingPaid = false) => {
    setIsMarkingPaid(markingPaid);
    setOpenId(id);
  };

  const togglePaid = (occurrence: BillOccurrence, isPaid: boolean) => {
    if (!isPaid) void markOccurrenceUnpaid(occurrence.id);
    else if (isEstimated(occurrence)) openDetails(occurrence.id, true);
    else void markOccurrencePaid(occurrence.id);
  };

  const rowActions = (occurrence: BillOccurrence): ActionMenuItem[] | undefined => {
    const actions = canMove
      ? moveActions(occurrence, graceDaysByItemId[occurrence.itemId] ?? 0, periods, today)
      : [];
    if (currentPeriod && !occurrence.isPaid && occurrence.periodId !== currentPeriod.id)
      actions.push({
        id: 'move-to-current',
        label: 'Move to current paycheck',
        description: `${formatShortDate(currentPeriod.startDate)} · Still needs paying`,
        onAction: () => void moveToCurrent(occurrence, currentPeriod),
      });
    if (billsById[occurrence.itemId]?.type === 'plannedExpense')
      actions.push(allowanceAction(() => setPickingFor(occurrence)));
    return actions.length > 0 ? actions : undefined;
  };

  return (
    <>
      <ul className="occurrence-list">
        {occurrences.map((occurrence) => (
          <BillRow
            key={occurrence.id}
            name={occurrence.name}
            dueDate={occurrence.dueDate}
            amountCents={amountOf(occurrence)}
            categoryName={categoryName(occurrence.categoryId)}
            isEstimated={isEstimated(occurrence)}
            isAutoPay={autoPayItemIds.has(occurrence.itemId)}
            isPaid={occurrence.isPaid}
            isOverdue={!occurrence.isPaid && occurrence.dueDate < today}
            isLocked={occurrence.locked}
            isMoved={occurrence.dueDate !== occurrence.originalDueDate}
            isPayoffPlanned={occurrence.plannedPayoff}
            onPress={() => openDetails(occurrence.id)}
            onTogglePaid={(isPaid) => togglePaid(occurrence, isPaid)}
            actions={rowActions(occurrence)}
          />
        ))}
      </ul>
      <OccurrenceDetailSheet
        occurrence={openOccurrence}
        periods={periods}
        today={today}
        paymentUrl={
          openOccurrence
            ? (openOccurrence.itemKind === 'debt' ? debtsById : billsById)[openOccurrence.itemId]
                ?.paymentUrl
            : undefined
        }
        isMarkingPaid={isMarkingPaid}
        onSave={(id, details) => saveOccurrenceDetails(id, details, today)}
        onClose={() => setOpenId(null)}
      />
      <BottomSheet
        title="Which allowance?"
        isOpen={pickingFor !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setPickingFor(null);
        }}
      >
        <p className="occurrence-list__picker-hint">
          Its amount is added to that allowance for this paycheck.
        </p>
        <ul className="occurrence-list__picker">
          {allowances.map((allowance) => (
            <li key={allowance.id}>
              <Button isFullWidth onPress={() => pickAllowance(allowance.id)}>
                {allowance.name}
              </Button>
            </li>
          ))}
          <li>
            <Button isFullWidth variant="primary" onPress={() => pickAllowance(null)}>
              {`New allowance: ${pickingFor?.name ?? ''}`}
            </Button>
          </li>
        </ul>
      </BottomSheet>
    </>
  );
}
