import { Plus } from 'lucide-react';
import { useState } from 'react';
import { ActionMenu } from '../../components/ActionMenu';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { MoneyField } from '../../components/MoneyField';
import { TextField } from '../../components/TextField';
import type { Allowance } from '../../data/schemas';
import { formatMoney } from '../../functions/formatMoney';
import { centsToPercent, percentToCents } from '../../functions/percentOfTotal';
import type {
  MiniBudgetGroupSummary,
  MiniBudgetLineSummary,
} from '../../functions/summarizeMiniBudget';
import { useDraftValue } from '../../functions/useDraftValue';
import './MiniBudgetGroup.css';

export interface MiniBudgetGroupProps {
  group: MiniBudgetGroupSummary;
  /** Spending target (for percentages), not money added. */
  totalCents: number;
  splitMode: Allowance['splitMode'];
  onRename: (name: string) => void;
  onRemove: () => void;
  onMakeEven: () => void;
  /** A new group total; the lines are rescaled to match. */
  onSetTotal: (cents: number) => void;
  onAddLine: (name: string) => void;
  onSaveLine: (id: string, changes: { name?: string; plannedCents?: number }) => void;
  onRemoveLine: (id: string) => void;
}

type NameSheet =
  | { kind: 'addLine' }
  | { kind: 'renameGroup' }
  | { kind: 'renameLine'; line: MiniBudgetLineSummary }
  | null;

type RemoveSheet = { kind: 'group' } | { kind: 'line'; line: MiniBudgetLineSummary } | null;

const NAME_SHEET_TITLES = {
  addLine: 'Add a line',
  renameGroup: 'Rename group',
  renameLine: 'Rename line',
};

/** One group in a mini budget (e.g. "Kids"): its total, its lines, and what's been spent. */
export function MiniBudgetGroup({
  group,
  totalCents,
  splitMode,
  onRename,
  onRemove,
  onMakeEven,
  onSetTotal,
  onAddLine,
  onSaveLine,
  onRemoveLine,
}: MiniBudgetGroupProps) {
  const headingId = `mini-budget-group-${group.id}`;
  const [nameSheet, setNameSheet] = useState<NameSheet>(null);
  const [removeSheet, setRemoveSheet] = useState<RemoveSheet>(null);
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);

  const openNameSheet = (next: NameSheet) => {
    setNameSheet(next);
    setName(
      next?.kind === 'renameGroup' ? group.name : next?.kind === 'renameLine' ? next.line.name : '',
    );
    setNameError(null);
  };

  const saveName = () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError('Add a name.');
      return;
    }
    if (nameSheet?.kind === 'addLine') onAddLine(trimmed);
    if (nameSheet?.kind === 'renameGroup') onRename(trimmed);
    if (nameSheet?.kind === 'renameLine') onSaveLine(nameSheet.line.id, { name: trimmed });
    openNameSheet(null);
  };

  const confirmRemove = () => {
    if (removeSheet?.kind === 'group') onRemove();
    if (removeSheet?.kind === 'line') onRemoveLine(removeSheet.line.id);
    setRemoveSheet(null);
  };

  const removeName = removeSheet?.kind === 'line' ? removeSheet.line.name : group.name;

  return (
    <section className="mini-budget-group" aria-labelledby={headingId}>
      <div className="mini-budget-group__header">
        <h3 id={headingId} className="mini-budget-group__name">
          {group.name}
        </h3>
        <ActionMenu
          label={`More for ${group.name}`}
          items={[
            {
              id: 'rename',
              label: 'Rename',
              onAction: () => openNameSheet({ kind: 'renameGroup' }),
            },
            {
              id: 'even',
              label: 'Make lines even',
              description: 'Splits this group’s total evenly across its lines.',
              isDisabled: group.lines.length < 2,
              onAction: onMakeEven,
            },
            {
              id: 'remove',
              label: 'Remove',
              isWarning: true,
              onAction: () => setRemoveSheet({ kind: 'group' }),
            },
          ]}
        />
      </div>

      {group.lines.length > 0 ? (
        <GroupTotalField
          groupName={group.name}
          plannedCents={group.plannedCents}
          totalCents={totalCents}
          splitMode={splitMode}
          spentCents={group.spentCents}
          onSetTotal={onSetTotal}
        />
      ) : (
        <p className="mini-budget-group__hint">No lines yet.</p>
      )}

      {group.lines.length > 0 && (
        <ul className="mini-budget-group__lines" aria-label={`${group.name} lines`}>
          {group.lines.map((line) => (
            <LineRow
              key={line.id}
              line={line}
              onSave={(plannedCents) => onSaveLine(line.id, { plannedCents })}
              onRename={() => openNameSheet({ kind: 'renameLine', line })}
              onRemove={() => setRemoveSheet({ kind: 'line', line })}
            />
          ))}
        </ul>
      )}

      <Button
        variant="quiet"
        aria-label={`Add a line to ${group.name}`}
        onPress={() => openNameSheet({ kind: 'addLine' })}
      >
        <Plus aria-hidden="true" size={20} /> Add a line
      </Button>

      <BottomSheet
        title={nameSheet ? NAME_SHEET_TITLES[nameSheet.kind] : ''}
        isOpen={nameSheet !== null}
        onOpenChange={(isOpen) => !isOpen && openNameSheet(null)}
        footer={
          <>
            <Button onPress={() => openNameSheet(null)}>Cancel</Button>
            <Button variant="primary" onPress={saveName}>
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
            setNameError(null);
          }}
          errorMessage={nameError ?? undefined}
          description={
            nameSheet?.kind === 'addLine' ? 'For example, a person or a place.' : undefined
          }
        />
      </BottomSheet>

      <BottomSheet
        title={`Remove ${removeName}?`}
        isOpen={removeSheet !== null}
        onOpenChange={(isOpen) => !isOpen && setRemoveSheet(null)}
        footer={
          <>
            <Button onPress={() => setRemoveSheet(null)}>Cancel</Button>
            <Button variant="danger" onPress={confirmRemove}>
              Remove
            </Button>
          </>
        }
      >
        <p>
          {removeSheet?.kind === 'group'
            ? 'This removes the group and its lines.'
            : 'This removes the line.'}{' '}
          Anything already bought from {removeSheet?.kind === 'group' ? 'them' : 'it'} moves to “Not
          planned yet”, so the spending still counts.
        </p>
      </BottomSheet>
    </section>
  );
}

interface GroupTotalFieldProps {
  groupName: string;
  plannedCents: number;
  totalCents: number;
  spentCents: number;
  splitMode: Allowance['splitMode'];
  onSetTotal: (cents: number) => void;
}

function GroupTotalField({
  groupName,
  plannedCents,
  totalCents,
  spentCents,
  splitMode,
  onSetTotal,
}: GroupTotalFieldProps) {
  const [cents, setCents] = useDraftValue<number | null>(plannedCents);
  const savedPercent = String(centsToPercent(plannedCents, totalCents));
  const [percent, setPercent] = useDraftValue(savedPercent);
  const spent = `${formatMoney(spentCents)} spent`;

  if (splitMode === 'percent' && totalCents > 0) {
    const commitPercent = () => {
      const value = Number(percent.trim());
      if (percent.trim() === '' || !Number.isFinite(value) || value < 0) {
        setPercent(savedPercent);
        return;
      }
      const next = percentToCents(value, totalCents);
      if (next !== plannedCents) onSetTotal(next);
    };
    return (
      <TextField
        label={`${groupName} share (%)`}
        value={percent}
        onChange={setPercent}
        onBlur={commitPercent}
        inputMode="decimal"
        description={`${formatMoney(plannedCents)} planned · ${spent}`}
      />
    );
  }

  return (
    <MoneyField
      label={`${groupName} total`}
      valueCents={cents}
      onChange={setCents}
      onBlur={() => {
        if (cents === null) setCents(plannedCents);
        else if (cents !== plannedCents) onSetTotal(cents);
      }}
      description={`Changing it rescales the lines below · ${spent}`}
    />
  );
}

interface LineRowProps {
  line: MiniBudgetLineSummary;
  onSave: (plannedCents: number) => void;
  onRename: () => void;
  onRemove: () => void;
}

function LineRow({ line, onSave, onRename, onRemove }: LineRowProps) {
  const [cents, setCents] = useDraftValue<number | null>(line.plannedCents);
  return (
    <li className="mini-budget-group__line">
      <div className="mini-budget-group__line-amount">
        <MoneyField
          label={`${line.name} planned`}
          valueCents={cents}
          onChange={setCents}
          onBlur={() => {
            const next = cents ?? 0;
            setCents(next);
            if (next !== line.plannedCents) onSave(next);
          }}
          description={`${formatMoney(line.spentCents)} spent`}
        />
      </div>
      <ActionMenu
        label={`More for ${line.name}`}
        items={[
          { id: 'rename', label: 'Rename', onAction: onRename },
          { id: 'remove', label: 'Remove', isWarning: true, onAction: onRemove },
        ]}
      />
    </li>
  );
}
