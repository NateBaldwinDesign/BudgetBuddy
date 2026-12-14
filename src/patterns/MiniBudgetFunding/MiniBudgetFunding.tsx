import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { ListRow } from '../../components/ListRow';
import { MoneyField } from '../../components/MoneyField';
import { Select, type SelectOption } from '../../components/Select';
import { formatMoney } from '../../functions/formatMoney';
import './MiniBudgetFunding.css';

export type FundingSource = 'paycheck' | 'savings';

export interface FundingRow {
  id: string;
  source: FundingSource;
  /** The paycheck's or savings goal's id. */
  sourceId: string;
  /** e.g. "Dec 4 paycheck" or "From Christmas fund". */
  label: string;
  cents: number;
}

export interface FundingChange {
  source: FundingSource;
  sourceId: string;
  cents: number;
}

export interface MiniBudgetFundingProps {
  rows: readonly FundingRow[];
  paychecks: readonly SelectOption<string>[];
  /** Savings goals, labeled with what's saved, e.g. "Christmas fund ($500.00 saved)". */
  goals: readonly SelectOption<string>[];
  onSave: (change: FundingChange) => void;
  onRemove: (id: string) => void;
}

const SOURCES = [
  { value: 'paycheck', label: 'Paycheck' },
  { value: 'savings', label: 'Savings' },
] as const;

type Editing = { mode: 'add' } | { mode: 'edit'; row: FundingRow };

/** Money a mini budget gets from paychecks and savings goals, with a sheet to add or change it. */
export function MiniBudgetFunding({
  rows,
  paychecks,
  goals,
  onSave,
  onRemove,
}: MiniBudgetFundingProps) {
  const [editing, setEditing] = useState<Editing | null>(null);
  const close = () => setEditing(null);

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
              end={formatMoney(row.cents)}
              onPress={() => setEditing({ mode: 'edit', row })}
            />
          ))}
        </ul>
      )}
      <Button variant="secondary" onPress={() => setEditing({ mode: 'add' })}>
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
            editing={editing}
            rows={rows}
            paychecks={paychecks}
            goals={goals}
            onSave={(change) => {
              onSave(change);
              close();
            }}
            onRemove={(id) => {
              onRemove(id);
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

  const used = new Set(rows.filter((item) => item.source === source).map((item) => item.sourceId));
  const options = (source === 'paycheck' ? paychecks : goals).filter(
    (option) => !used.has(option.value),
  );
  const canSave = sourceId !== null && cents !== null && cents > 0;

  return (
    <div className="mini-budget-funding__form">
      {!row && (
        <>
          <ChoiceGroup
            label="From"
            options={SOURCES}
            value={source}
            onChange={(next) => {
              setSource(next);
              setSourceId(null);
            }}
            description="Saving up over many paychecks? Use a Savings goal, then pull from it here."
          />
          {source === 'paycheck' ? (
            <Select
              label="Paycheck"
              options={options}
              value={sourceId}
              onChange={setSourceId}
              description="Shows on that paycheck as money set aside."
            />
          ) : (
            <Select
              label="Savings goal"
              options={options}
              value={sourceId}
              onChange={setSourceId}
              isDisabled={options.length === 0}
              description={
                options.length === 0
                  ? 'No savings goals to pull from.'
                  : 'Takes the money out of that goal.'
              }
            />
          )}
        </>
      )}
      <MoneyField label="Amount" valueCents={cents} onChange={setCents} />
      <div className="mini-budget-funding__actions">
        <Button
          variant="primary"
          isFullWidth
          isDisabled={!canSave}
          onPress={() => {
            if (sourceId !== null && cents !== null) onSave({ source, sourceId, cents });
          }}
        >
          Save
        </Button>
        {row && (
          <Button variant="secondary" isFullWidth onPress={() => onRemove(row.id)}>
            Remove
          </Button>
        )}
        <Button variant="quiet" isFullWidth onPress={onCancel}>
          Cancel
        </Button>
      </div>
    </div>
  );
}
