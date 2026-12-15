import { Plus } from 'lucide-react';
import { useMemo, useState, type ReactNode } from 'react';
import { Link, useLocation, useSearch } from 'wouter';
import { useShallow } from 'zustand/react/shallow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { MiniBudgetOverview } from '../../components/MiniBudgetOverview';
import { DateField } from '../../components/DateField';
import { MoneyField } from '../../components/MoneyField';
import { ProportionBar } from '../../components/ProportionBar';
import { StatCard } from '../../components/StatCard';
import { StatusBanner } from '../../components/StatusBanner';
import { Tabs } from '../../components/Tabs';
import { TextField } from '../../components/TextField';
import { toastQueue } from '../../components/Toast/toastQueue';
import type { Allowance, MiniBudgetFunding as MiniBudgetFundingRow } from '../../data/schemas';
import {
  useAllowancesStore,
  useMiniBudgetFundingStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePayPeriodsStore,
  usePurchasesStore,
  useSavingsGoalsStore,
} from '../../data/stores/entityStores';
import {
  addMiniBudgetGroup,
  addMiniBudgetLine,
  duplicateMiniBudget,
  removeMiniBudgetFunding,
  removeMiniBudgetGroup,
  removeMiniBudgetLine,
  renameMiniBudgetGroup,
  saveMiniBudgetLine,
  setPaycheckFunding,
  setPlannedAmounts,
  setSavingsFunding,
} from '../../data/stores/miniBudgetActions';
import { describeMiniBudgetWindow } from '../../functions/describeMiniBudgetWindow';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import { listFundingPaychecks } from '../../functions/listFundingPaychecks';
import { fillToTotal, makeGroupEven, rescaleGroup } from '../../functions/planMiniBudgetLines';
import { comparePlainDates, todayPlainDate } from '../../functions/plainDate';
import { summarizeMiniBudget } from '../../functions/summarizeMiniBudget';
import { useDraftValue } from '../../functions/useDraftValue';
import { MiniBudgetFunding, type FundingRow } from '../../patterns/MiniBudgetFunding';
import { MiniBudgetGroup } from '../../patterns/MiniBudgetGroup';
import './MiniBudgetPage.css';

export interface MiniBudgetPageProps {
  params: { id: string };
}

const SPLIT_OPTIONS = [
  { value: 'percent', label: '%' },
  { value: 'dollars', label: '$' },
] as const;

const UNDO_TIMEOUT_MS = 8000;
const MAX_PAYCHECK_CHOICES = 12;

/** Plans many planned amounts at once, then offers to put the old ones back. */
async function applyWithUndo(plan: ReadonlyMap<string, number>, message: string) {
  const previous = await setPlannedAmounts(plan);
  toastQueue.add(
    { message, actionLabel: 'Undo', onAction: () => void setPlannedAmounts(previous) },
    { timeout: UNDO_TIMEOUT_MS },
  );
}

function useMiniBudgetRows(id: string) {
  const forBudget = <Row extends { allowanceId: string | null; deleted: boolean }>(
    byId: Record<string, Row>,
  ) => Object.values(byId).filter((row) => !row.deleted && row.allowanceId === id);
  const groups = useMiniBudgetGroupsStore(useShallow((state) => forBudget(state.byId)));
  const lines = useMiniBudgetLinesStore(useShallow((state) => forBudget(state.byId)));
  const funding = useMiniBudgetFundingStore(useShallow((state) => forBudget(state.byId)));
  const purchases = usePurchasesStore(useShallow((state) => forBudget(state.byId)));
  return { groups, lines, funding, purchases };
}

/** Money in from paychecks and savings goals, with the choices for adding more. */
function useFundingChoices(budget: Allowance, funding: readonly MiniBudgetFundingRow[]) {
  const periodsById = usePayPeriodsStore((state) => state.byId);
  const goalsById = useSavingsGoalsStore((state) => state.byId);
  return useMemo(() => {
    const paycheckLabel = (id: string | null) => {
      const period = id ? periodsById[id] : undefined;
      return period ? `${formatShortDate(period.startDate)} paycheck` : 'A paycheck';
    };
    const goalName = (id: string | null) => (id ? goalsById[id]?.name : undefined) ?? 'savings';
    const rows: FundingRow[] = funding.map((row) => ({
      id: row.id,
      source: row.source,
      sourceId: (row.source === 'paycheck' ? row.periodId : row.goalId) ?? '',
      label:
        row.source === 'paycheck' ? paycheckLabel(row.periodId) : `From ${goalName(row.goalId)}`,
      cents: row.amountCents,
      transferStatus: row.transferStatus,
      transferredCents: row.transferredCents,
    }));
    const paychecks = listFundingPaychecks(
      Object.values(periodsById),
      budget.endDate,
      todayPlainDate(),
      MAX_PAYCHECK_CHOICES,
    ).map((period) => ({ value: period.id, label: paycheckLabel(period.id) }));
    const goals = Object.values(goalsById)
      .filter((goal) => !goal.deleted)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((goal) => ({
        value: goal.id,
        label: `${goal.name} (${formatMoney(goal.balanceCents)} saved)`,
      }));
    return { rows, paychecks, goals };
  }, [budget, funding, periodsById, goalsById]);
}

/** A mini budget (like Christmas gifts) on its own page: money in, groups, lines, and spending. */
export function MiniBudgetPage({ params }: MiniBudgetPageProps) {
  const status = useAllowancesStore((state) => state.status);
  const budgetId = params.id.split('?')[0] ?? params.id;
  const budget = useAllowancesStore((state) => state.byId[budgetId]);
  const backLink = <Link href="/allowances">← Allowances</Link>;

  if (!budget || budget.deleted || budget.kind !== 'miniBudget') {
    if (status === 'idle' || status === 'loading') {
      return (
        <>
          {backLink}
          <p role="status">Loading…</p>
        </>
      );
    }
    return (
      <>
        {backLink}
        <h1>Mini budget not found</h1>
        <p>It may have been removed. Go back to Allowances to see the rest.</p>
      </>
    );
  }

  return <MiniBudgetEditor budget={budget} backLink={backLink} />;
}

function MiniBudgetEditor({ budget, backLink }: { budget: Allowance; backLink: ReactNode }) {
  const [location] = useLocation();
  const search = useSearch();
  const fundingId = new URLSearchParams(location.split('?')[1] ?? search).get('funding');
  const { groups, lines, funding, purchases } = useMiniBudgetRows(budget.id);
  const summary = useMemo(
    () => summarizeMiniBudget({ budget, funding, groups, lines, purchases }),
    [budget, funding, groups, lines, purchases],
  );
  const fundingChoices = useFundingChoices(budget, funding);
  const { save } = useAllowancesStore.getState();
  const [otherMoney, setOtherMoney] = useDraftValue<number | null>(budget.otherMoneyCents);
  const [isAddingGroup, setIsAddingGroup] = useState(false);
  const [detailsMode, setDetailsMode] = useState<DetailsMode | null>(null);
  const [view, setView] = useState('edit');
  const plannedLines = summary.groups.flatMap((group) =>
    group.lines.map((line) => ({ ...line, groupId: group.id })),
  );
  const canFill =
    summary.totalCents > 0 &&
    plannedLines.length > 0 &&
    summary.plannedCents !== summary.totalCents;

  return (
    <div className="mini-budget-page">
      {backLink}
      <div className="mini-budget-page__title">
        <h1>{budget.name}</h1>
        <p className="mini-budget-page__window">
          {describeMiniBudgetWindow(budget.startDate, budget.endDate)}
        </p>
        <div className="mini-budget-page__title-actions">
          <Button variant="secondary" onPress={() => setDetailsMode('edit')}>
            Edit details
          </Button>
          <Button variant="secondary" onPress={() => setDetailsMode('duplicate')}>
            Duplicate
          </Button>
        </div>
      </div>

      <Tabs
        label="Mini budget views"
        selectedId={view}
        onChange={setView}
        items={[
          {
            id: 'edit',
            label: 'Edit',
            content: (
              <div className="mini-budget-page__view">
                <section className="mini-budget-page__section" aria-labelledby="mini-budget-money">
                  <h2 id="mini-budget-money">Money</h2>
                  <MiniBudgetFunding
                    {...fundingChoices}
                    key={`${budget.id}:${fundingId ?? ''}`}
                    initialEditingId={fundingId}
                    onSave={async ({ source, sourceId, cents, transferStatus }) => {
                      if (source === 'paycheck')
                        await setPaycheckFunding(budget.id, sourceId, cents, transferStatus);
                      else {
                        const result = await setSavingsFunding(
                          budget.id,
                          sourceId,
                          cents,
                          todayPlainDate(),
                        );
                        if (result === null)
                          throw new Error(
                            'That savings goal is no longer available. Choose another goal.',
                          );
                      }
                    }}
                    onRemove={async (id) => {
                      await removeMiniBudgetFunding(id);
                    }}
                  />
                  <MoneyField
                    label="Other money"
                    valueCents={otherMoney}
                    onChange={setOtherMoney}
                    onBlur={() => {
                      const next = otherMoney ?? 0;
                      setOtherMoney(next);
                      if (next !== budget.otherMoneyCents)
                        void save({ ...budget, otherMoneyCents: next });
                    }}
                    description="Money from anywhere else, like gift cards or cash."
                  />
                  <div className="mini-budget-page__stats">
                    <StatCard label="Money in" value={formatMoney(summary.totalCents)} />
                    <StatCard label="Planned" value={formatMoney(summary.plannedCents)} />
                    <StatCard
                      label="Spent"
                      value={formatMoney(summary.spentCents)}
                      detail={
                        summary.leftToSpendCents < 0
                          ? `${formatMoney(-summary.leftToSpendCents)} over`
                          : `${formatMoney(summary.leftToSpendCents)} left`
                      }
                    />
                  </div>
                </section>

                <section className="mini-budget-page__section" aria-labelledby="mini-budget-plan">
                  <h2 id="mini-budget-plan">Plan</h2>
                  <ProportionBar
                    label="How the money is planned"
                    totalCents={summary.totalCents}
                    segments={summary.groups.map((group) => ({
                      id: group.id,
                      label: group.name,
                      cents: group.plannedCents,
                    }))}
                  />
                  {summary.leftToPlanCents < 0 && (
                    <StatusBanner
                      level="watch"
                      reasons={[]}
                      title={`${formatMoney(-summary.leftToPlanCents)} more is planned than you have`}
                      message="Lower some lines, add more money, or use the full total to scale everything to fit."
                    />
                  )}
                  <div className="mini-budget-page__plan-controls">
                    <ChoiceGroup
                      label="Plan in"
                      options={SPLIT_OPTIONS}
                      value={budget.splitMode}
                      onChange={(splitMode) => void save({ ...budget, splitMode })}
                      isDisabled={summary.totalCents === 0}
                      description={
                        summary.totalCents === 0
                          ? 'Add money first to plan in percentages.'
                          : undefined
                      }
                    />
                    <Button
                      isDisabled={!canFill}
                      onPress={() =>
                        void applyWithUndo(
                          fillToTotal(plannedLines, summary.totalCents),
                          `Planned the full ${formatMoney(summary.totalCents)}`,
                        )
                      }
                    >
                      Use the full total
                    </Button>
                  </div>

                  {summary.groups.map((group) => (
                    <MiniBudgetGroup
                      key={group.id}
                      group={group}
                      totalCents={summary.totalCents}
                      splitMode={budget.splitMode}
                      onRename={(name) => void renameMiniBudgetGroup(group.id, name)}
                      onRemove={() => void removeMiniBudgetGroup(group.id)}
                      onMakeEven={() =>
                        void applyWithUndo(
                          makeGroupEven(plannedLines, group.id),
                          `Made ${group.name} even`,
                        )
                      }
                      onSetTotal={(cents) =>
                        void applyWithUndo(
                          rescaleGroup(plannedLines, group.id, cents),
                          `Rescaled ${group.name} to ${formatMoney(cents)}`,
                        )
                      }
                      onAddLine={(name) => void addMiniBudgetLine(budget.id, group.id, name)}
                      onSaveLine={(id, changes) => void saveMiniBudgetLine(id, changes)}
                      onRemoveLine={(id) => void removeMiniBudgetLine(id)}
                    />
                  ))}
                  {summary.groups.length === 0 && (
                    <p className="mini-budget-page__hint">
                      Add groups to plan by, like “Kids” or “Travel”. Each group holds lines, like
                      one per person.
                    </p>
                  )}
                  <Button variant="primary" onPress={() => setIsAddingGroup(true)}>
                    <Plus aria-hidden="true" size={20} /> Add a group
                  </Button>
                  {summary.notPlannedYetSpentCents > 0 && (
                    <p className="mini-budget-page__hint">
                      Not planned yet: {formatMoney(summary.notPlannedYetSpentCents)} spent
                    </p>
                  )}
                </section>
              </div>
            ),
          },
          { id: 'simple', label: 'Simple view', content: <MiniBudgetOverview summary={summary} /> },
        ]}
      />

      <AddGroupSheet
        isOpen={isAddingGroup}
        onClose={() => setIsAddingGroup(false)}
        onAdd={(name) => void addMiniBudgetGroup(budget.id, name)}
      />
      <DetailsSheet
        key={detailsMode ?? 'closed'}
        budget={budget}
        mode={detailsMode ?? 'edit'}
        isOpen={detailsMode !== null}
        onClose={() => setDetailsMode(null)}
      />
    </div>
  );
}

function AddGroupSheet({
  isOpen,
  onClose,
  onAdd,
}: {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (name: string) => void;
}) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const close = () => {
    setName('');
    setError(null);
    onClose();
  };
  const handleSave = () => {
    if (!name.trim()) {
      setError('Add a name.');
      return;
    }
    onAdd(name.trim());
    close();
  };
  return (
    <BottomSheet
      title="Add a group"
      isOpen={isOpen}
      onOpenChange={(open) => !open && close()}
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
        description="For example, “Kids” or “Travel”."
      />
    </BottomSheet>
  );
}

type DetailsMode = 'edit' | 'duplicate';

/** Edits the name and dates, or picks them for a copy of this mini budget. */
function DetailsSheet({
  budget,
  mode,
  isOpen,
  onClose,
}: {
  budget: Allowance;
  mode: DetailsMode;
  isOpen: boolean;
  onClose: () => void;
}) {
  const [, navigate] = useLocation();
  const { save } = useAllowancesStore.getState();
  const isDuplicate = mode === 'duplicate';
  const [name, setName] = useState(isDuplicate ? `${budget.name} (copy)` : budget.name);
  const [startDate, setStartDate] = useState(budget.startDate ?? '');
  const [endDate, setEndDate] = useState(budget.endDate ?? '');
  const [nameError, setNameError] = useState<string | null>(null);
  const [dateError, setDateError] = useState<string | null>(null);

  const handleSave = () => {
    if (!name.trim()) {
      setNameError('Add a name.');
      return;
    }
    if (startDate && endDate && comparePlainDates(endDate, startDate) < 0) {
      setDateError('The end date can’t be before the start date.');
      return;
    }
    const details = { name: name.trim(), startDate: startDate || null, endDate: endDate || null };
    if (isDuplicate) {
      void duplicateMiniBudget(budget.id, details).then((copyId) =>
        navigate(`/allowances/${copyId}`),
      );
    } else {
      void save({ ...budget, ...details });
    }
    onClose();
  };

  return (
    <BottomSheet
      title={isDuplicate ? `Duplicate ${budget.name}` : 'Edit details'}
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      footer={
        <>
          <Button onPress={onClose}>Cancel</Button>
          <Button variant="primary" onPress={handleSave}>
            {isDuplicate ? 'Duplicate' : 'Save'}
          </Button>
        </>
      }
    >
      {isDuplicate && (
        <p className="mini-budget-page__hint">
          Groups, lines, and planned amounts are copied. Money in and purchases stay here.
        </p>
      )}
      <TextField
        label="Name"
        value={name}
        onChange={(next) => {
          setName(next);
          setNameError(null);
        }}
        errorMessage={nameError ?? undefined}
      />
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
      {!isDuplicate && (
        <div className="mini-budget-page__danger-zone">
          <p className="mini-budget-page__hint">
            Archiving hides it from the lists. Its purchases stay. You can restore it from
            Allowances.
          </p>
          <Button
            onPress={() => {
              void save({ ...budget, archived: true });
              onClose();
              navigate('/allowances');
            }}
          >
            Archive
          </Button>
        </div>
      )}
    </BottomSheet>
  );
}

export default MiniBudgetPage;
