import { Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ArchivableList } from '../../components/ArchivableList';
import { BottomSheet } from '../../components/BottomSheet';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { Button } from '../../components/Button';
import { MoneyField } from '../../components/MoneyField';
import { Select } from '../../components/Select';
import { Switch } from '../../components/Switch';
import { TextField } from '../../components/TextField';
import type { Allowance, Category } from '../../data/schemas';
import { formatMoney } from '../../functions/formatMoney';
import { validateCategoryName } from '../../functions/validateCategoryName';
import './AllowanceManager.css';

type AllowanceFrequency = Allowance['frequency'];

const FREQUENCY_OPTIONS = [
  { value: 'paycheck', label: 'Each paycheck' },
  { value: 'month', label: 'Each month' },
] as const;

type MonthPaycheck = Allowance['monthPaycheck'];

const MONTH_PAYCHECK_OPTIONS = [
  { value: 'first', label: '1st paycheck' },
  { value: 'second', label: '2nd paycheck' },
  { value: 'split', label: 'Split evenly' },
] as const;

const MONTH_PAYCHECK_HINTS: Record<MonthPaycheck, string> = {
  first:
    'The whole amount comes out of the first paycheck each month. In months with three paychecks, the others set none aside.',
  second:
    'The whole amount comes out of the second paycheck each month. In months with three paychecks, the others set none aside.',
  split:
    'Split evenly across the paychecks that start in each month. In months with three paychecks, each one sets aside a little less.',
};

const MONTH_PAYCHECK_LABELS: Record<MonthPaycheck, string> = {
  first: 'Monthly, 1st paycheck',
  second: 'Monthly, 2nd paycheck',
  split: 'Monthly',
};

export interface AllowanceValues {
  name: string;
  categoryId: string | null;
  flexible: boolean;
  frequency: AllowanceFrequency;
  /** For monthly allowances: which paycheck of the month it comes out of. */
  monthPaycheck: MonthPaycheck;
  /** Usual amount to spend each paycheck (or each month), or null for none. */
  usualAmountCents: number | null;
}

export interface AllowanceManagerProps {
  allowances: readonly Allowance[];
  /** Categories an allowance can be tagged with. */
  categories: readonly Category[];
  /** Allowances that purchases or limits use. These can be archived but not removed. */
  usedAllowanceIds: ReadonlySet<string>;
  /** Each allowance's usual amount (per paycheck or per month), by allowance id. */
  usualAmounts: ReadonlyMap<string, number>;
  onAdd: (values: AllowanceValues) => void;
  onSave: (allowance: Allowance, values: AllowanceValues) => void;
  onSetArchived: (allowance: Allowance, archived: boolean) => void;
  onRemove: (allowance: Allowance) => void;
  /** Only these allowances are listed (e.g. search results). All are listed when left out. */
  visibleIds?: ReadonlySet<string>;
  /** Shown instead of the lists when `visibleIds` leaves nothing to show. */
  emptyState?: ReactNode;
}

type Editing = { mode: 'add' } | { mode: 'edit'; allowance: Allowance } | null;

const NO_CATEGORY = 'none';

/** The list of allowances with add, edit (name, category, usual amount, flexible), archive, and remove. */
export function AllowanceManager({
  allowances,
  categories,
  usedAllowanceIds,
  usualAmounts,
  onAdd,
  onSave,
  onSetArchived,
  onRemove,
  visibleIds,
  emptyState,
}: AllowanceManagerProps) {
  const [editing, setEditing] = useState<Editing>(null);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [usual, setUsual] = useState<number | null>(null);
  const [flexible, setFlexible] = useState(false);
  const [frequency, setFrequency] = useState<AllowanceFrequency>('paycheck');
  const [monthPaycheck, setMonthPaycheck] = useState<MonthPaycheck>('first');
  const [error, setError] = useState<string | null>(null);

  const shown = visibleIds
    ? allowances.filter((allowance) => visibleIds.has(allowance.id))
    : allowances;
  const current = editing?.mode === 'edit' ? editing.allowance : null;
  const isUsed = current ? usedAllowanceIds.has(current.id) : false;
  const categoryName = new Map(categories.map((category) => [category.id, category.name]));
  const categoryOptions = [
    { value: NO_CATEGORY, label: 'No category' },
    ...categories
      .filter((category) => !category.archived || category.id === current?.categoryId)
      .sort((first, second) => first.name.localeCompare(second.name))
      .map((category) => ({ value: category.id, label: category.name })),
  ];

  const open = (next: Editing) => {
    const allowance = next?.mode === 'edit' ? next.allowance : null;
    setEditing(next);
    setName(allowance?.name ?? '');
    setCategoryId(allowance?.categoryId ?? null);
    setUsual(allowance ? (usualAmounts.get(allowance.id) ?? null) : null);
    setFlexible(allowance?.flexible ?? false);
    setFrequency(allowance?.frequency ?? 'paycheck');
    setMonthPaycheck(allowance?.monthPaycheck ?? 'first');
    setError(null);
  };
  const close = () => open(null);

  const subtitle = (allowance: Allowance) => {
    const parts = [
      allowance.categoryId ? categoryName.get(allowance.categoryId) : null,
      allowance.flexible ? 'Flexible' : null,
      allowance.frequency === 'month' ? MONTH_PAYCHECK_LABELS[allowance.monthPaycheck] : null,
      usedAllowanceIds.has(allowance.id) ? 'In use' : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : undefined;
  };
  const usualAmountText = (allowance: Allowance) => {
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
    const values = {
      name: name.trim(),
      categoryId,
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
        onEdit={(allowance) => open({ mode: 'edit', allowance })}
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
        <TextField
          label="Name"
          value={name}
          onChange={(next) => {
            setName(next);
            setError(null);
          }}
          errorMessage={error ?? undefined}
        />
        <Select
          label="Category"
          options={categoryOptions}
          value={categoryId ?? NO_CATEGORY}
          onChange={(next) => setCategoryId(next === NO_CATEGORY ? null : next)}
          description="Optional. Groups this with bills and debts of the same kind."
        />
        <ChoiceGroup
          label="How often"
          options={FREQUENCY_OPTIONS}
          value={frequency}
          onChange={setFrequency}
        />
        {frequency === 'month' && (
          <>
            <ChoiceGroup
              label="Which paycheck"
              options={MONTH_PAYCHECK_OPTIONS}
              value={monthPaycheck}
              onChange={setMonthPaycheck}
            />
            <p className="allowance-manager__hint">{MONTH_PAYCHECK_HINTS[monthPaycheck]}</p>
          </>
        )}
        <MoneyField
          label={frequency === 'month' ? 'Usual amount each month' : 'Usual amount each paycheck'}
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
            Fun money, like dates or eating out. When a paycheck runs short, we’ll suggest trimming
            flexible allowances first. Must-haves, like groceries, stay as they are.
          </p>
        </div>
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
