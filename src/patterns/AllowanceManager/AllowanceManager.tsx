import { Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ArchivableList } from '../../components/ArchivableList';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { DateField } from '../../components/DateField';
import { MoneyField } from '../../components/MoneyField';
import { Switch } from '../../components/Switch';
import { TextField } from '../../components/TextField';
import type { Allowance } from '../../data/schemas';
import { describeMiniBudgetWindow } from '../../functions/describeMiniBudgetWindow';
import { formatMoney } from '../../functions/formatMoney';
import {
  FREQUENCY_OPTIONS,
  MONTH_PAYCHECK_HINTS,
  SECOND_PAYCHECK_SPENDING_HINT,
  MONTH_PAYCHECK_LABELS,
  MONTH_PAYCHECK_OPTIONS,
} from '../../functions/monthPaycheckOptions';
import { comparePlainDates, type PlainDate } from '../../functions/plainDate';
import { validateCategoryName } from '../../functions/validateCategoryName';
import './AllowanceManager.css';

type AllowanceFrequency = Allowance['frequency'];

type MonthPaycheck = Allowance['monthPaycheck'];

export interface AllowanceValues {
  name: string;
  flexible: boolean;
  frequency: AllowanceFrequency;
  /** For monthly allowances: which paycheck of the month it comes out of. */
  monthPaycheck: MonthPaycheck;
  /** Usual amount to spend each paycheck (or each month), or null for none. */
  usualAmountCents: number | null;
}

export interface MiniBudgetValues {
  name: string;
  /** First day it can be spent from, or null for no start. */
  startDate: PlainDate | null;
  /** Last day it can be spent from, or null for no end. */
  endDate: PlainDate | null;
}

type AllowanceType = 'regular' | 'miniBudget';

const TYPE_OPTIONS = [
  { value: 'regular', label: 'Allowance' },
  { value: 'miniBudget', label: 'Mini budget' },
] as const;

export interface AllowanceManagerProps {
  allowances: readonly Allowance[];
  /** Allowances that purchases or limits use. These can be archived but not removed. */
  usedAllowanceIds: ReadonlySet<string>;
  /** Each allowance's usual amount (per paycheck or per month), by allowance id. */
  usualAmounts: ReadonlyMap<string, number>;
  onAdd: (values: AllowanceValues) => void;
  onSave: (allowance: Allowance, values: AllowanceValues) => void;
  onSetArchived: (allowance: Allowance, archived: boolean) => void;
  onRemove: (allowance: Allowance) => void;
  /** Adds a mini budget (an allowance planned line by line, like Christmas gifts). */
  onAddMiniBudget: (values: MiniBudgetValues) => void;
  /** Opens a mini budget's own page. Mini budgets are edited there, not in this sheet. */
  onOpen: (allowance: Allowance) => void;
  onMoveFunding?: (allowance: Allowance) => void;
  /** Only these allowances are listed (e.g. search results). All are listed when left out. */
  visibleIds?: ReadonlySet<string>;
  /** Shown instead of the lists when `visibleIds` leaves nothing to show. */
  emptyState?: ReactNode;
}

type Editing = { mode: 'add' } | { mode: 'edit'; allowance: Allowance } | null;

/** The list of allowances with add, edit (name, usual amount, flexible), archive, and remove. */
export function AllowanceManager({
  allowances,
  usedAllowanceIds,
  usualAmounts,
  onAdd,
  onSave,
  onSetArchived,
  onRemove,
  onAddMiniBudget,
  onOpen,
  onMoveFunding,
  visibleIds,
  emptyState,
}: AllowanceManagerProps) {
  const [editing, setEditing] = useState<Editing>(null);
  const [name, setName] = useState('');
  const [usual, setUsual] = useState<number | null>(null);
  const [flexible, setFlexible] = useState(false);
  const [frequency, setFrequency] = useState<AllowanceFrequency>('paycheck');
  const [monthPaycheck, setMonthPaycheck] = useState<MonthPaycheck>('first');
  const [type, setType] = useState<AllowanceType>('regular');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);

  const shown = visibleIds
    ? allowances.filter((allowance) => visibleIds.has(allowance.id))
    : allowances;
  const current = editing?.mode === 'edit' ? editing.allowance : null;
  const isUsed = current ? usedAllowanceIds.has(current.id) : false;

  const open = (next: Editing) => {
    const allowance = next?.mode === 'edit' ? next.allowance : null;
    setEditing(next);
    setName(allowance?.name ?? '');
    setUsual(allowance ? (usualAmounts.get(allowance.id) ?? null) : null);
    setFlexible(allowance?.flexible ?? false);
    setFrequency(allowance?.frequency ?? 'paycheck');
    setMonthPaycheck(allowance?.monthPaycheck ?? 'first');
    setType('regular');
    setStartDate('');
    setEndDate('');
    setError(null);
    setDateError(null);
  };
  const close = () => open(null);

  const subtitle = (allowance: Allowance) => {
    if (allowance.kind === 'miniBudget') return 'Mini budget';
    const parts = [
      allowance.flexible ? 'Flexible' : null,
      allowance.frequency === 'month' ? MONTH_PAYCHECK_LABELS[allowance.monthPaycheck] : null,
      usedAllowanceIds.has(allowance.id) ? 'In use' : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : undefined;
  };
  const usualAmountText = (allowance: Allowance) => {
    if (allowance.kind === 'miniBudget') {
      return describeMiniBudgetWindow(allowance.startDate, allowance.endDate);
    }
    const amount = usualAmounts.get(allowance.id);
    if (amount === undefined) return 'Not set';
    return allowance.frequency === 'month' ? `${formatMoney(amount)} a month` : formatMoney(amount);
  };

  const handleSave = () => {
    const problem = validateCategoryName(name, allowances, current?.id, 'allowance');
    if (problem) {
      setError(problem);
      return;
    }
    if (!current && type === 'miniBudget') {
      if (startDate && endDate && comparePlainDates(endDate, startDate) < 0) {
        setDateError('The end date can’t be before the start date.');
        return;
      }
      onAddMiniBudget({
        name: name.trim(),
        startDate: startDate || null,
        endDate: endDate || null,
      });
      close();
      return;
    }
    const values = {
      name: name.trim(),
      flexible,
      frequency,
      monthPaycheck,
      usualAmountCents: usual,
    };
    if (current) onSave(current, values);
    else onAdd(values);
    close();
  };

  return (
    <div className="allowance-manager">
      <Button variant="primary" onPress={() => open({ mode: 'add' })}>
        <Plus aria-hidden="true" size={20} /> Add an allowance
      </Button>

      {shown.length === 0 && emptyState}

      <ArchivableList
        items={shown}
        label="Allowances"
        archivedLabel="Archived allowances"
        subtitle={subtitle}
        end={usualAmountText}
        onEdit={(allowance) =>
          allowance.kind === 'miniBudget' ? onOpen(allowance) : open({ mode: 'edit', allowance })
        }
        onRestore={(allowance) => onSetArchived(allowance, false)}
      />

      <BottomSheet
        title={current ? 'Edit allowance' : 'Add an allowance'}
        isOpen={editing !== null}
        onOpenChange={(isOpen) => !isOpen && close()}
        footer={
          <>
            <Button onPress={close}>Cancel</Button>
            <Button variant="primary" onPress={handleSave}>
              Save
            </Button>
          </>
        }
      >
        {!current && (
          <ChoiceGroup label="Type" options={TYPE_OPTIONS} value={type} onChange={setType} />
        )}
        <TextField
          label="Name"
          value={name}
          onChange={(next) => {
            setName(next);
            setError(null);
          }}
          errorMessage={error ?? undefined}
        />
        {type === 'miniBudget' ? (
          <>
            <p className="allowance-manager__hint">
              Plan a bigger expense line by line, like Christmas gifts or a vacation. You’ll add the
              money and lines next.
            </p>
            <DateField
              label="Start date"
              value={startDate}
              onChange={(next) => {
                setStartDate(next);
                setDateError(null);
              }}
              description="Optional. The first day you’ll spend from it."
            />
            <DateField
              label="End date (optional)"
              value={endDate}
              onChange={(next) => {
                setEndDate(next);
                setDateError(null);
              }}
              description="The last day you’ll spend from it."
              errorMessage={dateError ?? undefined}
            />
          </>
        ) : (
          <>
            <ChoiceGroup
              label="How often"
              options={FREQUENCY_OPTIONS}
              value={frequency}
              onChange={setFrequency}
              isDisabled={Boolean(current && onMoveFunding)}
              description={
                current && onMoveFunding
                  ? 'Existing timing stays unchanged to protect earlier paychecks.'
                  : undefined
              }
            />
            {frequency === 'month' && (
              <>
                <ChoiceGroup
                  label="Which paycheck"
                  options={MONTH_PAYCHECK_OPTIONS}
                  value={monthPaycheck}
                  onChange={setMonthPaycheck}
                  isDisabled={Boolean(current && onMoveFunding)}
                />
                <p className="allowance-manager__hint">
                  {MONTH_PAYCHECK_HINTS[monthPaycheck]}
                  {monthPaycheck === 'second' && ` ${SECOND_PAYCHECK_SPENDING_HINT}`}
                </p>
                {current && onMoveFunding && current.monthPaycheck !== 'split' && (
                  <Button
                    variant="secondary"
                    onPress={() => {
                      close();
                      onMoveFunding(current);
                    }}
                  >
                    Move allowance funding
                  </Button>
                )}
              </>
            )}
            <MoneyField
              label={
                frequency === 'month' ? 'Usual amount each month' : 'Usual amount each paycheck'
              }
              valueCents={usual}
              onChange={setUsual}
              description={
                frequency === 'month'
                  ? 'Changes this month and future ones. Leave empty for no set amount.'
                  : 'Changes this paycheck and future ones. Leave empty for no set amount.'
              }
            />
            <div className="allowance-manager__flexible">
              <Switch label="Flexible" isSelected={flexible} onChange={setFlexible} />
              <p className="allowance-manager__hint">
                Fun money, like dates or eating out. When a paycheck runs short, we’ll suggest
                trimming flexible allowances first. Must-haves, like groceries, stay as they are.
              </p>
            </div>
          </>
        )}
        {current && (
          <div className="allowance-manager__danger-zone">
            {isUsed ? (
              <>
                <p className="allowance-manager__hint">
                  This allowance is in use, so it can be archived instead of removed.
                </p>
                <Button
                  onPress={() => {
                    onSetArchived(current, true);
                    close();
                  }}
                >
                  Archive
                </Button>
              </>
            ) : (
              <Button
                variant="danger"
                onPress={() => {
                  onRemove(current);
                  close();
                }}
              >
                Remove
              </Button>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
