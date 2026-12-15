import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { ListRow } from '../../components/ListRow';
import { MoneyField } from '../../components/MoneyField';
import { Select, type SelectOption } from '../../components/Select';
import type { MiniBudgetFunding as MiniBudgetFundingData } from '../../data/schemas';
import { formatMoney } from '../../functions/formatMoney';
import './MiniBudgetFunding.css';

export type FundingSource = 'paycheck' | 'savings';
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
}

export interface FundingChange {
  source: FundingSource;
  sourceId: string;
  cents: number;
  transferStatus?: TransferStatus;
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
}

const SOURCES = [
  { value: 'paycheck', label: 'Paycheck' },
  { value: 'savings', label: 'Savings' },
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
}: MiniBudgetFundingProps) {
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
  const wasCompleted =
    row?.source === 'paycheck' &&
    (row.transferStatus === 'transferred' || row.transferStatus === 'notNeeded');
  const transferredCents =
    row?.transferredCents ?? (row?.transferStatus === 'transferred' ? row.cents : 0);

  const used = new Set(rows.filter((item) => item.source === source).map((item) => item.sourceId));
  const options = (source === 'paycheck' ? paychecks : goals).filter(
    (option) => !used.has(option.value),
  );
  const canSave =
    sourceId !== null &&
    cents !== null &&
    cents > 0 &&
    (source !== 'paycheck' || transferStatus !== '');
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
            description="Saving up over many paychecks? Use a Savings goal, then pull from it here."
          />
          {source === 'paycheck' ? (
            <Select
              label="Paycheck"
              options={options}
              value={sourceId}
              onChange={setSourceId}
              isDisabled={isSaving}
              description="Shows on that paycheck as money set aside."
            />
          ) : (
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
          )}
        </>
      )}
      <MoneyField
        label="Amount"
        valueCents={cents}
        isDisabled={isSaving}
        onChange={(next) => {
          setCents(next);
          if (wasCompleted) {
            setTransferStatus(next === row.cents ? (row.transferStatus ?? 'untracked') : '');
          }
        }}
      />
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
            if (!canSave || sourceId === null || cents === null) return;
            const change: FundingChange = { source, sourceId, cents };
            if (source === 'paycheck' && transferStatus !== '')
              change.transferStatus = transferStatus;
            void submit(() => onSave(change));
          }}
        >
          {isSaving ? 'Saving…' : 'Save'}
        </Button>
        {row && (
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
