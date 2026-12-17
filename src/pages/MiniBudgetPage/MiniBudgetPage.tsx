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
  useSavingsPlansStore,
  useMiniBudgetSavingsLinksStore,
  useMiniBudgetReleasesStore,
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
import { useMiniBudgetAccounting } from '../../data/stores/miniBudgetSetAside';
import {
  addMiniBudgetOtherMoney,
  linkMiniBudgetSavings,
  unlinkMiniBudgetSavings,
  releaseMiniBudgetReserve,
  setMiniBudgetFundingAvailability,
} from '../../data/stores/miniBudgetReserveActions';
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
        row.source === 'paycheck'
          ? paycheckLabel(row.periodId)
          : row.source === 'other'
            ? 'Other money'
            : `From ${goalName(row.goalId)}`,
      cents: row.amountCents,
      transferStatus: row.transferStatus,
      transferredCents: row.transferredCents,
      availableDate: row.availableDate,
      needsAvailability:
        row.migrationState === 'needsAvailability' ||
        (row.source !== 'paycheck' && !row.availableDate),
      isCanonical:
        row.sourceKind === 'linkedOpening' ||
        row.sourceKind === 'linkedDeposit' ||
        row.sourceKind === 'linkedPlan',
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
  const error = useAllowancesStore((state) => state.error);
  const fundingStatus = useMiniBudgetFundingStore((state) => state.status);
  const linksStatus = useMiniBudgetSavingsLinksStore((state) => state.status);
  const releasesStatus = useMiniBudgetReleasesStore((state) => state.status);
  const purchasesStatus = usePurchasesStore((state) => state.status);
  const plansStatus = useSavingsPlansStore((state) => state.status);
  const budgetId = params.id.split('?')[0] ?? params.id;
  const budget = useAllowancesStore((state) => state.byId[budgetId]);
  const backLink = <Link href="/allowances">← Allowances</Link>;
  const sourceStatuses = [fundingStatus, linksStatus, releasesStatus, purchasesStatus, plansStatus];
  if (status === 'loading' || status === 'idle' || sourceStatuses.includes('loading'))
    return (
      <>
        {backLink}
        <p role="status">Loading…</p>
      </>
    );
  if (sourceStatuses.includes('error'))
    return (
      <>
        {backLink}
        <h1>Mini budget could not load</h1>
        <p role="alert">
          Some saved source information could not be read. Reopen the mini budget and try again
          before changing reserved money.
        </p>
      </>
    );
  if (status === 'error')
    return (
      <>
        {backLink}
        <h1>Mini budget could not load</h1>
        <p role="alert">{error ?? 'Saved information could not be read. Try loading it again.'}</p>
        <Button onPress={() => void useAllowancesStore.getState().load()}>Retry loading</Button>
      </>
    );

  if (!budget || budget.deleted || budget.kind !== 'miniBudget') {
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
  const today = todayPlainDate();
  const accounting = useMiniBudgetAccounting(today);
  const ownReserves = [...accounting.reserves.values()].filter(
    (row) => row.funding.allowanceId === budget.id,
  );
  const availableCents = ownReserves
    .filter((row) => row.availableDate && row.availableDate <= today)
    .reduce((sum, row) => sum + row.remainingCents, 0);
  const futureReservedCents = ownReserves
    .filter((row) => row.availableDate && row.availableDate > today)
    .reduce((sum, row) => sum + row.remainingCents, 0);
  const links = useMiniBudgetSavingsLinksStore((state) => state.byId);
  const goals = useSavingsGoalsStore((state) => state.byId);
  const plans = useSavingsPlansStore((state) => state.byId);
  const activeLink = Object.values(links).find(
    (row) => row.allowanceId === budget.id && !row.deleted && !row.unlinkedDate,
  );
  const goal = activeLink ? goals[activeLink.goalId] : undefined;
  const linkedGoal = goal
    ? {
        id: goal.id,
        name: goal.name,
        balanceCents: goal.balanceCents,
        pendingCents: Object.values(plans)
          .filter((row) => !row.deleted && row.goalId === goal.id && !row.isTransferred)
          .reduce(
            (sum, row) => sum + Math.max(0, row.amountCents - (row.transferredCents ?? 0)),
            0,
          ),
      }
    : undefined;
  const [target, setTarget] = useDraftValue<number | null>(summary.targetCents ?? null);
  const [targetError, setTargetError] = useState<string | null>(null);
  const saveTarget = async () => {
    const latest = useAllowancesStore.getState().byId[budget.id];
    if (!latest || target === latest.spendingTargetCents) return;
    try {
      setTargetError(null);
      await save({ ...latest, spendingTargetCents: target });
    } catch (cause) {
      setTargetError(
        cause instanceof Error ? cause.message : 'Could not save the target. Try again.',
      );
    }
  };
  const legacyOther: FundingRow[] =
    budget.otherMoneyCents > 0 &&
    !funding.some((row) => row.sourceKind === 'otherMoney' && row.sourceRecordId === budget.id)
      ? [
          {
            id: `other_${budget.id}`,
            source: 'other',
            sourceId: '',
            label: 'Other money (existing)',
            cents: budget.otherMoneyCents,
            availableDate: budget.otherMoneyAvailableDate ?? null,
            needsAvailability: !budget.otherMoneyAvailableDate,
          },
        ]
      : [];
  const periods = usePayPeriodsStore((state) => state.byId);
  const currentOrFuturePaychecks = useMemo(
    () =>
      Object.values(periods)
        .filter((row) => !row.deleted && row.endDate >= today)
        .sort((a, b) => a.startDate.localeCompare(b.startDate))
        .map((row) => ({ value: row.id, label: `${formatShortDate(row.startDate)} paycheck` })),
    [periods, today],
  );
  const returnGoals = fundingChoices.goals.filter((option) =>
    funding.some(
      (row) =>
        row.sourceKind === 'manualSavings' &&
        !row.savingsLinkId &&
        row.goalId === option.value &&
        (accounting.reserves.get(row.id)?.remainingCents ?? 0) > 0,
    ),
  );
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
                  <MoneyField
                    label="Spending target"
                    valueCents={target}
                    onChange={setTarget}
                    onBlur={() => void saveTarget()}
                    description="Optional. What you intend to spend, separate from money reserved. Changing or clearing it does not rescale your lines."
                    errorMessage={targetError ?? undefined}
                  />
                  <MiniBudgetFunding
                    {...fundingChoices}
                    rows={[...fundingChoices.rows, ...legacyOther]}
                    availableCents={availableCents}
                    today={today}
                    issues={accounting.issues}
                    linkedGoal={linkedGoal}
                    goalPreviews={Object.fromEntries(
                      Object.values(goals).map((item) => [
                        item.id,
                        {
                          actualCents: item.balanceCents,
                          pendingCents: Object.values(plans)
                            .filter(
                              (row) => !row.deleted && row.goalId === item.id && !row.isTransferred,
                            )
                            .reduce(
                              (sum, row) =>
                                sum + Math.max(0, row.amountCents - (row.transferredCents ?? 0)),
                              0,
                            ),
                          manualCents: funding
                            .filter(
                              (row) =>
                                row.source === 'savings' &&
                                row.goalId === item.id &&
                                !row.savingsLinkId,
                            )
                            .reduce((sum, row) => sum + row.amountCents, 0),
                        },
                      ]),
                    )}
                    goals={fundingChoices.goals.filter(
                      (option) =>
                        !Object.values(links).some(
                          (row) => !row.deleted && !row.unlinkedDate && row.goalId === option.value,
                        ),
                    )}
                    returnGoals={returnGoals}
                    onLink={async (goalId) => {
                      await linkMiniBudgetSavings(budget.id, goalId, today);
                    }}
                    onUnlink={
                      activeLink
                        ? async () => {
                            await unlinkMiniBudgetSavings(activeLink.id, today);
                          }
                        : undefined
                    }
                    onRelease={async (cents, date, destination) => {
                      await releaseMiniBudgetReserve(budget.id, cents, date, destination);
                    }}
                    releasePaychecks={currentOrFuturePaychecks}
                    onAvailability={async (id, date, earlier) => {
                      await setMiniBudgetFundingAvailability(id, date, earlier);
                    }}
                    key={`${budget.id}:${fundingId ?? ''}`}
                    initialEditingId={fundingId}
                    onSave={async ({
                      source,
                      sourceId,
                      cents,
                      transferStatus,
                      date,
                      fundingId: editingId,
                    }) => {
                      if (source === 'paycheck')
                        await setPaycheckFunding(budget.id, sourceId, cents, transferStatus);
                      else if (editingId) {
                        throw new Error(
                          'To add more money, choose Add money for a new dated entry. To correct availability, confirm the date below. Existing consumed money cannot be rewritten.',
                        );
                      } else if (source === 'other') {
                        await addMiniBudgetOtherMoney(budget.id, cents, date ?? today);
                      } else {
                        const previousTotal = funding
                          .filter(
                            (row) =>
                              row.source === 'savings' &&
                              row.goalId === sourceId &&
                              !row.savingsLinkId &&
                              (!row.sourceKind || row.sourceKind === 'manualSavings'),
                          )
                          .reduce((sum, row) => sum + row.amountCents, 0);
                        const result = await setSavingsFunding(
                          budget.id,
                          sourceId,
                          previousTotal + cents,
                          date ?? today,
                        );
                        if (result === null)
                          throw new Error(
                            'That savings goal is no longer available. Choose another goal.',
                          );
                      }
                    }}
                    onRemove={async (id) => {
                      if (id === `other_${budget.id}`)
                        throw new Error(
                          'This existing Other money amount needs an explicit correction. Confirm its availability first; it cannot be silently removed.',
                        );
                      await removeMiniBudgetFunding(id);
                    }}
                  />
                  <div className="mini-budget-page__stats">
                    <StatCard
                      label="Spending target"
                      value={
                        summary.targetCents === null ? 'Not set' : formatMoney(summary.totalCents)
                      }
                    />
                    <StatCard label="Planned" value={formatMoney(summary.plannedCents)} />
                    <StatCard
                      label="Spent in total"
                      value={formatMoney(summary.spentCents)}
                      detail={
                        summary.leftToSpendCents === null
                          ? 'No spending target'
                          : summary.leftToSpendCents < 0
                            ? `${formatMoney(-summary.leftToSpendCents)} over`
                            : `${formatMoney(summary.leftToSpendCents)} left`
                      }
                    />
                    <StatCard
                      label="Reserved and available"
                      value={
                        accounting.issues.length ? 'Needs your choice' : formatMoney(availableCents)
                      }
                    />
                    <StatCard
                      label="Reserved for later"
                      value={
                        accounting.issues.length
                          ? 'Needs your choice'
                          : formatMoney(futureReservedCents)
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
                  {summary.leftToPlanCents !== null && summary.leftToPlanCents < 0 && (
                    <StatusBanner
                      level="watch"
                      reasons={[]}
                      title={`${formatMoney(-summary.leftToPlanCents)} more is planned than the target`}
                      message="Lower some lines, change the spending target, or use the full target to scale everything to fit."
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
                          ? 'Set a spending target to plan in percentages. Dollar line amounts stay unchanged.'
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
                      Use the full target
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
          {
            id: 'simple',
            label: 'Simple view',
            content: (
              <MiniBudgetOverview
                summary={summary}
                availableCents={availableCents}
                futureReservedCents={futureReservedCents}
                issues={accounting.issues}
              />
            ),
          },
        ]}
      />

      <AddGroupSheet
        isOpen={isAddingGroup}
        onClose={() => setIsAddingGroup(false)}
        onAdd={async (name) => {
          await addMiniBudgetGroup(budget.id, name);
        }}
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
  onAdd: (name: string) => void | Promise<void>;
}) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const close = () => {
    setName('');
    setError(null);
    onClose();
  };
  const handleSave = async () => {
    if (!name.trim()) {
      setError('Add a name.');
      return;
    }
    try {
      setIsSaving(true);
      await onAdd(name.trim());
      close();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not add the group. Try again.');
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <BottomSheet
      title="Add a group"
      isOpen={isOpen}
      onOpenChange={(open) => !open && close()}
      footer={
        <>
          <Button isDisabled={isSaving} onPress={close}>
            Cancel
          </Button>
          <Button variant="primary" isDisabled={isSaving} onPress={() => void handleSave()}>
            {isSaving ? 'Saving…' : 'Save'}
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
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      setNameError('Add a name.');
      return;
    }
    if (startDate && endDate && comparePlainDates(endDate, startDate) < 0) {
      setDateError('The end date can’t be before the start date.');
      return;
    }
    const details = { name: name.trim(), startDate: startDate || null, endDate: endDate || null };
    setIsSaving(true);
    setSaveError(null);
    try {
      if (isDuplicate) {
        const copyId = await duplicateMiniBudget(budget.id, details);
        navigate(`/allowances/${copyId}`);
      } else {
        const latest = useAllowancesStore.getState().byId[budget.id];
        if (latest) await save({ ...latest, ...details });
      }
      onClose();
    } catch (cause) {
      setSaveError(
        cause instanceof Error ? cause.message : 'Could not save the details. Try again.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <BottomSheet
      title={isDuplicate ? `Duplicate ${budget.name}` : 'Edit details'}
      isOpen={isOpen}
      onOpenChange={(open) => !open && onClose()}
      footer={
        <>
          <Button isDisabled={isSaving} onPress={onClose}>
            Cancel
          </Button>
          <Button variant="primary" isDisabled={isSaving} onPress={() => void handleSave()}>
            {isSaving ? 'Saving…' : isDuplicate ? 'Duplicate' : 'Save'}
          </Button>
        </>
      }
    >
      {saveError && <p role="alert">{saveError}</p>}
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
            isDisabled={isSaving}
            onPress={() => {
              const archive = async () => {
                setIsSaving(true);
                setSaveError(null);
                try {
                  const latest = useAllowancesStore.getState().byId[budget.id];
                  if (latest) await save({ ...latest, archived: true });
                  onClose();
                  navigate('/allowances');
                } catch (cause) {
                  setSaveError(
                    cause instanceof Error
                      ? cause.message
                      : 'Could not archive the mini budget. Try again.',
                  );
                } finally {
                  setIsSaving(false);
                }
              };
              void archive();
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
