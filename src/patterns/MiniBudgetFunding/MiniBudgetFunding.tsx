import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { DateField } from '../../components/DateField';
import { ListRow } from '../../components/ListRow';
import { MoneyField } from '../../components/MoneyField';
import { Select, type SelectOption } from '../../components/Select';
import type { MiniBudgetFunding as MiniBudgetFundingData } from '../../data/schemas';
import { formatMoney } from '../../functions/formatMoney';
import { todayPlainDate, type PlainDate } from '../../functions/plainDate';
import './MiniBudgetFunding.css';

export type FundingSource = 'paycheck' | 'savings' | 'other';
type TransferStatus = MiniBudgetFundingData['transferStatus'];

export interface FundingRow {
  id: string;
  source: FundingSource;
  /** The paycheck's or savings goal's id. */
  sourceId: string;
  /** e.g. "Dec 4 paycheck" or "From Christmas fund". */
  label: string;
  cents: number;
  transferStatus?: TransferStatus;
  /** Previously recorded movement, kept when a revised total is still planned. */
  transferredCents?: number;
  availableDate?: PlainDate | null;
  needsAvailability?: boolean;
  isCanonical?: boolean;
  remainingCents?: number;
}

export interface FundingChange {
  source: FundingSource;
  sourceId: string;
  cents: number;
  transferStatus?: TransferStatus;
  date?: PlainDate;
  fundingId?: string;
}

export interface MiniBudgetFundingProps {
  rows: readonly FundingRow[];
  paychecks: readonly SelectOption<string>[];
  /** Savings goals, labeled with what's saved, e.g. "Christmas fund ($500.00 saved)". */
  goals: readonly SelectOption<string>[];
  /** Opens this exact row when it is available; opening never changes its status. */
  initialEditingId?: string | null;
  onSave: (change: FundingChange) => void | Promise<void>;
  onRemove: (id: string) => void | Promise<void>;
  today?: PlainDate;
  availableCents?: number;
  linkedGoal?: { id: string; name: string; balanceCents: number; pendingCents: number };
  onLink?: (goalId: string) => Promise<void>;
  onUnlink?: () => Promise<void>;
  onRelease?: (
    cents: number,
    date: PlainDate,
    destination: { periodId: string } | { goalId: string },
  ) => Promise<void>;
  onAvailability?: (id: string, date: PlainDate, allowEarlierPurchases?: boolean) => Promise<void>;
  issues?: readonly string[];
  returnGoals?: readonly SelectOption<string>[];
  releasePaychecks?: readonly SelectOption<string>[];
  goalPreviews?: Readonly<
    Record<string, { actualCents: number; pendingCents: number; manualCents: number }>
  >;
}

const SOURCES = [
  { value: 'paycheck', label: 'Paycheck' },
  { value: 'savings', label: 'Savings' },
  { value: 'other', label: 'Other money' },
] as const;

const TRANSFER_OPTIONS = [
  { value: 'planned', label: 'Planned — not transferred yet' },
  { value: 'transferred', label: 'Transferred' },
  { value: 'notNeeded', label: 'No transfer needed' },
] as const;

const TRANSFER_LABELS: Record<TransferStatus, string> = {
  planned: 'Planned — not transferred yet',
  transferred: 'Transferred',
  notNeeded: 'No transfer needed',
  untracked: 'Transfer status needs checking',
};

type Editing = { mode: 'add' } | { mode: 'edit'; row: FundingRow };

/** Money a mini budget gets from paychecks and savings goals, with a sheet to add or change it. */
export function MiniBudgetFunding({
  rows,
  paychecks,
  goals,
  initialEditingId,
  onSave,
  onRemove,
  today = todayPlainDate(),
  availableCents = 0,
  linkedGoal,
  onLink,
  onUnlink,
  onRelease,
  onAvailability,
  issues = [],
  returnGoals = [],
  releasePaychecks,
  goalPreviews,
}: MiniBudgetFundingProps) {
  const [operation, setOperation] = useState<'link' | 'unlink' | 'release' | null>(null);
  const [manualEditing, setManualEditing] = useState<Editing | null>(null);
  const [dismissedId, setDismissedId] = useState<string | null>(null);
  const requestedRow =
    initialEditingId !== dismissedId ? rows.find((row) => row.id === initialEditingId) : undefined;
  const editing: Editing | null = requestedRow
    ? { mode: 'edit', row: requestedRow }
    : manualEditing;
  const open = (next: Editing) => {
    setDismissedId(initialEditingId ?? null);
    setManualEditing(next);
  };
  const close = () => {
    setDismissedId(initialEditingId ?? null);
    setManualEditing(null);
  };

  return (
    <div className="mini-budget-funding">
      <p>
        Purchases use eligible reserved money first, then their own paycheck. Later funding does not
        repay past purchases.
      </p>
      {issues.length > 0 && <p role="status">Needs your choice: {issues.join(' ')}</p>}
      {linkedGoal && (
        <p>
          Linked to {linkedGoal.name}: {formatMoney(linkedGoal.balanceCents)} actually saved ·{' '}
          {formatMoney(linkedGoal.pendingCents)} planned, not transferred. Paycheck allocations are
          already included in Savings, not a second amount set aside.
        </p>
      )}
      {rows.length === 0 ? (
        <p className="mini-budget-funding__empty">No money from paychecks or savings yet.</p>
      ) : (
        <ul className="mini-budget-funding__list" aria-label="Money in">
          {rows.map((row) => (
            <ListRow
              key={row.id}
              title={row.label}
              subtitle={
                row.source === 'paycheck'
                  ? TRANSFER_LABELS[row.transferStatus ?? 'untracked']
                  : row.needsAvailability
                    ? 'Needs your choice — confirm when this money became available'
                    : row.availableDate
                      ? `Available from ${row.availableDate}`
                      : undefined
              }
              end={formatMoney(row.cents)}
              onPress={() => open({ mode: 'edit', row })}
            />
          ))}
        </ul>
      )}
      <Button variant="secondary" onPress={() => open({ mode: 'add' })}>
        Add money
      </Button>
      {!linkedGoal && onLink && (
        <Button variant="secondary" onPress={() => setOperation('link')}>
          Link savings goal
        </Button>
      )}
      {linkedGoal && onUnlink && (
        <Button variant="secondary" onPress={() => setOperation('unlink')}>
          Unlink savings goal
        </Button>
      )}
      {onRelease && (
        <Button
          variant="secondary"
          isDisabled={availableCents <= 0 || issues.length > 0}
          onPress={() => setOperation('release')}
        >
          Release reserved money
        </Button>
      )}
      <BottomSheet
        title={
          operation === 'link'
            ? 'Link savings goal'
            : operation === 'unlink'
              ? 'Unlink savings goal'
              : 'Release reserved money'
        }
        isOpen={operation !== null}
        onOpenChange={(open) => !open && setOperation(null)}
      >
        {operation && (
          <ReserveOperation
            key={operation}
            operation={operation}
            today={today}
            availableCents={availableCents}
            linkedGoal={linkedGoal}
            goals={goals}
            paychecks={releasePaychecks ?? paychecks}
            returnGoals={returnGoals}
            onLink={onLink}
            onUnlink={onUnlink}
            onRelease={onRelease}
            onClose={() => setOperation(null)}
            goalPreviews={goalPreviews}
          />
        )}
      </BottomSheet>
      <BottomSheet
        title={editing?.mode === 'edit' ? editing.row.label : 'Add money'}
        isOpen={editing !== null}
        onOpenChange={(open) => {
          if (!open) close();
        }}
      >
        {editing && (
          <FundingForm
            key={editing.mode === 'edit' ? editing.row.id : 'add'}
            editing={editing}
            rows={rows}
            paychecks={paychecks}
            goals={goals}
            today={today}
            linkedGoal={linkedGoal}
            onAvailability={
              onAvailability
                ? async (...args) => {
                    await onAvailability(...args);
                    close();
                  }
                : undefined
            }
            onSave={async (change) => {
              await onSave(change);
              close();
            }}
            onRemove={async (id) => {
              await onRemove(id);
              close();
            }}
            onCancel={close}
          />
        )}
      </BottomSheet>
    </div>
  );
}

interface FundingFormProps extends Omit<MiniBudgetFundingProps, 'rows'> {
  editing: Editing;
  rows: readonly FundingRow[];
  onCancel: () => void;
}

function FundingForm({
  editing,
  rows,
  paychecks,
  goals,
  onSave,
  onRemove,
  onCancel,
  today = todayPlainDate(),
  linkedGoal,
  onAvailability,
}: FundingFormProps) {
  const row = editing.mode === 'edit' ? editing.row : null;
  const [source, setSource] = useState<FundingSource>(row?.source ?? 'paycheck');
  const [sourceId, setSourceId] = useState<string | null>(row?.sourceId ?? null);
  const [cents, setCents] = useState<number | null>(row?.cents ?? null);
  const [transferStatus, setTransferStatus] = useState<TransferStatus | ''>(
    row ? (row.transferStatus ?? 'untracked') : 'planned',
  );
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState(row?.availableDate ?? today);
  const [earlier, setEarlier] = useState('exclude');
  const [confirmedEarlier, setConfirmedEarlier] = useState('no');
  const wasCompleted =
    row?.source === 'paycheck' &&
    (row.transferStatus === 'transferred' || row.transferStatus === 'notNeeded');
  const transferredCents =
    row?.transferredCents ?? (row?.transferStatus === 'transferred' ? row.cents : 0);

  const used = new Set(rows.filter((item) => item.source === source).map((item) => item.sourceId));
  const options = (source === 'paycheck' ? paychecks : goals).filter(
    (option) => source === 'savings' || !used.has(option.value),
  );
  const canSave =
    (source === 'other' || sourceId !== null) &&
    cents !== null &&
    cents > 0 &&
    (source !== 'paycheck' || transferStatus !== '') &&
    (source === 'paycheck' || date !== '') &&
    (!row?.isCanonical || source === 'paycheck');
  const transferDescription =
    transferStatus === ''
      ? 'Choose the transfer status for the revised total before saving.'
      : transferStatus === 'untracked'
        ? 'We never recorded whether this money was moved. Choose its status when you have checked.'
        : transferStatus === 'planned' && transferredCents > 0
          ? `${formatMoney(transferredCents)} was previously marked transferred. Keeping the revised total planned does not undo that recorded movement.`
          : 'This reserves money in your paycheck. Only choose Transferred after moving it, or No transfer needed if it stays in checking. This app does not move money.';

  const submit = async (action: () => void | Promise<void>) => {
    setIsSaving(true);
    setError(null);
    try {
      await action();
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message
          ? cause.message
          : 'Could not save your changes. Try again.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mini-budget-funding__form">
      {!row && (
        <>
          <ChoiceGroup
            label="From"
            options={SOURCES}
            value={source}
            isDisabled={isSaving}
            onChange={(next) => {
              setSource(next);
              setSourceId(null);
              setTransferStatus('planned');
            }}
            description="Reserve from a paycheck, add a dated savings top-up, or add cash or gift cards. You can also link a dedicated savings goal."
          />
          {source === 'paycheck' ? (
            <Select
              label="Paycheck"
              options={options}
              value={sourceId}
              onChange={setSourceId}
              isDisabled={isSaving}
              description={
                linkedGoal
                  ? 'Edits the savings plan for this paycheck. Already included in Savings; not set aside twice.'
                  : 'Reserved from this paycheck. It cannot cover purchases in earlier paychecks.'
              }
            />
          ) : source === 'savings' ? (
            <Select
              label="Savings goal"
              options={options}
              value={sourceId}
              onChange={setSourceId}
              isDisabled={isSaving || options.length === 0}
              description={
                options.length === 0
                  ? 'No savings goals to pull from.'
                  : 'Takes the money out of that goal.'
              }
            />
          ) : null}
        </>
      )}
      <MoneyField
        label="Amount"
        valueCents={cents}
        isDisabled={isSaving || (row?.isCanonical && source !== 'paycheck')}
        onChange={(next) => {
          setCents(next);
          if (wasCompleted) {
            setTransferStatus(next === row.cents ? (row.transferStatus ?? 'untracked') : '');
          }
        }}
      />
      {source !== 'paycheck' && (
        <DateField
          label="Available from"
          value={date}
          onChange={setDate}
          isDisabled={isSaving || row?.isCanonical}
          description="New money is available from this date for new purchases. It does not repay purchases already recorded."
        />
      )}
      {row?.isCanonical && source !== 'paycheck' && (
        <p>
          This amount comes from the linked goal’s recorded money. Change the original savings
          entry, not this reference.
        </p>
      )}
      {row && source !== 'paycheck' && !row.isCanonical && onAvailability && (
        <>
          <ChoiceGroup
            label="Existing purchases"
            value={earlier}
            onChange={setEarlier}
            options={[
              { value: 'exclude', label: 'Keep existing purchases unchanged' },
              { value: 'include', label: 'Review earlier availability' },
            ]}
            description="By default, confirming a date does not reimburse existing purchases."
          />
          {earlier === 'include' && (
            <ChoiceGroup
              label="Confirm consequences"
              value={confirmedEarlier}
              onChange={setConfirmedEarlier}
              options={[
                { value: 'no', label: 'Do not change earlier purchases' },
                { value: 'yes', label: 'Allow earlier purchase coverage to change' },
              ]}
              description="This can move earlier purchases from their paychecks to this reserve, change savings balances and carryover. Continue only to correct the recorded history."
            />
          )}
          <Button
            isDisabled={isSaving || !date || (earlier === 'include' && confirmedEarlier !== 'yes')}
            onPress={() => void submit(() => onAvailability(row.id, date, earlier === 'include'))}
          >
            Confirm availability
          </Button>
        </>
      )}
      {source === 'paycheck' && (
        <ChoiceGroup
          label="Transfer status"
          options={TRANSFER_OPTIONS}
          value={transferStatus}
          onChange={setTransferStatus}
          description={transferDescription}
          isDisabled={isSaving}
        />
      )}
      {error && <p role="alert">{error}</p>}
      <div className="mini-budget-funding__actions">
        <Button
          variant="primary"
          isFullWidth
          isDisabled={!canSave || isSaving}
          onPress={() => {
            if (!canSave || (source !== 'other' && sourceId === null) || cents === null) return;
            const change: FundingChange = { source, sourceId: sourceId ?? '', cents };
            if (source === 'paycheck' && transferStatus !== '')
              change.transferStatus = transferStatus;
            if (source !== 'paycheck') change.date = date;
            if (row && source !== 'paycheck') change.fundingId = row.id;
            void submit(() => onSave(change));
          }}
        >
          {isSaving ? 'Saving…' : 'Save'}
        </Button>
        {row && !row.isCanonical && (
          <Button
            variant="secondary"
            isFullWidth
            isDisabled={isSaving}
            onPress={() => void submit(() => onRemove(row.id))}
          >
            Remove
          </Button>
        )}
        <Button variant="quiet" isFullWidth isDisabled={isSaving} onPress={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function ReserveOperation({
  operation,
  today,
  availableCents,
  linkedGoal,
  goals,
  paychecks,
  returnGoals,
  onLink,
  onUnlink,
  onRelease,
  onClose,
  goalPreviews,
}: Pick<
  MiniBudgetFundingProps,
  'linkedGoal' | 'goals' | 'paychecks' | 'onLink' | 'onUnlink' | 'onRelease' | 'goalPreviews'
> & {
  operation: 'link' | 'unlink' | 'release';
  today: PlainDate;
  availableCents: number;
  returnGoals: readonly SelectOption<string>[];
  onClose: () => void;
}) {
  const [goalId, setGoalId] = useState<string | null>(null);
  const [destinationId, setDestinationId] = useState<string | null>(null);
  const [destinationKind, setDestinationKind] = useState('paycheck');
  const [cents, setCents] = useState<number | null>(null);
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const label =
    operation === 'link'
      ? 'Link savings goal'
      : operation === 'unlink'
        ? 'Unlink savings goal'
        : 'Release reserved money';
  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      if (operation === 'link' && goalId) await onLink?.(goalId);
      if (operation === 'unlink') await onUnlink?.();
      if (operation === 'release' && cents && destinationId)
        await onRelease?.(
          cents,
          date,
          destinationKind === 'paycheck' ? { periodId: destinationId } : { goalId: destinationId },
        );
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save. Try again.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div className="mini-budget-funding__form">
      {operation === 'link' && (
        <>
          <Select
            label="Dedicated savings goal"
            value={goalId}
            onChange={setGoalId}
            options={goals}
            isDisabled={busy || goals.length === 0}
          />
          {goalId && (
            <p>
              {goalPreviews?.[goalId] && (
                <>
                  Actual saved: {formatMoney(goalPreviews[goalId].actualCents)} · Pending plans:{' '}
                  {formatMoney(goalPreviews[goalId].pendingCents)} · Existing manual contributions:{' '}
                  {formatMoney(goalPreviews[goalId].manualCents)}.{' '}
                </>
              )}
              {goals.find((goal) => goal.value === goalId)?.label}. Existing uncommitted money
              becomes available from now. Old purchases stay paid from their paychecks. This goal
              can be linked to only one mini budget. Existing plans and manual contributions must
              not count the same money twice.
            </p>
          )}
        </>
      )}
      {operation === 'unlink' && (
        <p>
          Past spending stays spent. The goal keeps its actual balance of{' '}
          {formatMoney(linkedGoal?.balanceCents ?? 0)}. Unspent linked money stops being available
          to this mini budget. Savings plans remain ({formatMoney(linkedGoal?.pendingCents ?? 0)}{' '}
          pending); they are not cancelled. New purchases use their paycheck unless another eligible
          reserve is available.
        </p>
      )}
      {operation === 'release' && (
        <>
          <p>
            {formatMoney(availableCents)} reserved and available now. Only the unused portion can be
            released.
          </p>
          <MoneyField
            label="Amount to release"
            valueCents={cents}
            onChange={setCents}
            isDisabled={busy}
          />
          <DateField
            label="Release date"
            value={date}
            onChange={setDate}
            isDisabled={busy}
            description="Today or later. A future release does not change today’s reserve."
          />
          {returnGoals.length > 0 && (
            <ChoiceGroup
              label="Release to"
              value={destinationKind}
              onChange={(value) => {
                setDestinationKind(value);
                setDestinationId(null);
              }}
              options={[
                { value: 'paycheck', label: 'Paycheck' },
                { value: 'savings', label: 'Original savings goal' },
              ]}
            />
          )}
          <Select
            label={
              destinationKind === 'paycheck' ? 'Destination paycheck' : 'Original savings goal'
            }
            options={destinationKind === 'paycheck' ? paychecks : returnGoals}
            value={destinationId}
            onChange={setDestinationId}
            isDisabled={busy}
          />
          {cents !== null && destinationId && (
            <p>
              Release {formatMoney(cents)} from this reserve{' '}
              {destinationKind === 'paycheck'
                ? `and credit ${paychecks.find((item) => item.value === destinationId)?.label}`
                : `back to ${returnGoals.find((item) => item.value === destinationId)?.label}`}{' '}
              on {date}. The original paycheck reservation is not changed.
            </p>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
      <Button
        variant="primary"
        isDisabled={
          busy ||
          (operation === 'link' && !goalId) ||
          (operation === 'release' &&
            (!cents || cents <= 0 || cents > availableCents || !destinationId || date < today))
        }
        onPress={() => void submit()}
      >
        {busy ? 'Saving…' : label}
      </Button>
      <Button variant="quiet" isDisabled={busy} onPress={onClose}>
        Cancel
      </Button>
    </div>
  );
}
