import { useMemo, useState } from 'react';
import { useLocation } from 'wouter';
import { useShallow } from 'zustand/react/shallow';
import { EmptyState } from '../../components/EmptyState';
import { FilterChips } from '../../components/FilterChips';
import type { Allowance } from '../../data/schemas';
import {
  useAllowances,
  useAllowancesStore,
  usePurchasesStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { createMiniBudget } from '../../data/stores/miniBudgetActions';
import { saveDefaultLimit } from '../../data/stores/spendingActions';
import { createId } from '../../functions/createId';
import {
  filterAllowances,
  isAllowanceListNarrowed,
  NO_ALLOWANCE_FILTERS,
  type AllowanceFilters,
} from '../../functions/filterAllowances';
import { todayPlainDate } from '../../functions/plainDate';
import {
  AllowanceManager,
  type AllowanceValues,
  type MiniBudgetValues,
} from '../../patterns/AllowanceManager';
import { ListFinder } from '../../patterns/ListFinder';
import { MoveAllowanceFundingSheet } from '../../views/MoveAllowanceFundingSheet';
import { usePayPeriodsStore } from '../../data/stores/entityStores';
import './AllowancesPage.css';

const allRows = <Row,>(byId: Record<string, Row>) => Object.values(byId);

function useUsedAllowanceIds(): Set<string> {
  const purchases = usePurchasesStore(useShallow((state) => allRows(state.byId)));
  const limits = useSpendingLimitsStore(useShallow((state) => allRows(state.byId)));
  return useMemo(
    () =>
      new Set(
        [...purchases, ...limits]
          .filter((row) => !row.deleted)
          .flatMap((row) => (row.allowanceId ? [row.allowanceId] : [])),
      ),
    [purchases, limits],
  );
}

function useUsualAmounts(): Map<string, number> {
  const limits = useSpendingLimitsStore(useShallow((state) => allRows(state.byId)));
  return useMemo(
    () =>
      new Map(
        limits
          .filter((limit) => !limit.deleted && limit.periodId === null)
          .map((limit) => [limit.allowanceId, limit.amountCents]),
      ),
    [limits],
  );
}

/** Allowances: how much we plan to spend on each kind of thing every paycheck. */
export function AllowancesPage() {
  const allowances = useAllowances();
  const usedAllowanceIds = useUsedAllowanceIds();
  const usualAmounts = useUsualAmounts();
  const { save, remove } = useAllowancesStore.getState();
  const today = todayPlainDate();
  const [, navigate] = useLocation();
  const [filters, setFilters] = useState<AllowanceFilters>(NO_ALLOWANCE_FILTERS);
  const [fundingPeriodId, setFundingPeriodId] = useState<string | null>(null);
  const periodsById = usePayPeriodsStore((state) => state.byId);
  const [fundingError, setFundingError] = useState<string | null>(null);
  const setFilter = (next: Partial<AllowanceFilters>) => setFilters({ ...filters, ...next });
  const clearFilters = () => setFilters(NO_ALLOWANCE_FILTERS);
  const isNarrowed = isAllowanceListNarrowed(filters);
  const visible = filterAllowances(allowances, filters, usualAmounts);

  const handleAdd = async ({ usualAmountCents, ...values }: AllowanceValues) => {
    const id = createId();
    await save({ id, ...values });
    if (usualAmountCents !== null) await saveDefaultLimit(id, usualAmountCents, today);
  };

  const handleAddMiniBudget = async (values: MiniBudgetValues) => {
    const id = await createMiniBudget(values);
    navigate(`/allowances/${id}`);
  };

  const handleSave = async (allowance: Allowance, values: AllowanceValues) => {
    const { usualAmountCents, ...fields } = values;
    if (
      fields.frequency !== allowance.frequency ||
      fields.monthPaycheck !== allowance.monthPaycheck
    ) {
      setFundingError(
        'Use Move allowance funding on a paycheck to change timing without changing history.',
      );
      return;
    }
    if (
      fields.name !== allowance.name ||
      fields.flexible !== allowance.flexible ||
      fields.frequency !== allowance.frequency ||
      fields.monthPaycheck !== allowance.monthPaycheck
    ) {
      await save({ ...allowance, ...fields });
    }
    if (usualAmountCents !== (usualAmounts.get(allowance.id) ?? null)) {
      await saveDefaultLimit(allowance.id, usualAmountCents, today);
    }
  };

  return (
    <>
      <h1>Allowances</h1>
      {fundingError && <p role="alert">{fundingError}</p>}
      <p className="allowances-page__hint">
        How much you plan to spend on each thing every paycheck, like groceries or gas. Mark fun
        money as flexible so we can suggest trimming it when a paycheck runs short. To change just
        one paycheck, use the Spending tab on the Paycheck page.
      </p>
      <ListFinder
        searchLabel="Search allowances"
        placeholder="Search allowances"
        search={filters.search}
        onSearchChange={(search) => setFilter({ search })}
        shownCount={visible.length}
        totalCount={allowances.length}
        isNarrowed={isNarrowed}
        onClear={clearFilters}
      >
        <FilterChips
          label="Usual amount"
          isLabelVisible
          collapseWhenNarrow
          value={filters.usualAmount}
          onChange={(usualAmount) => setFilter({ usualAmount })}
          options={[
            { id: 'all', label: 'All' },
            { id: 'set', label: 'Set' },
            { id: 'notSet', label: 'Not set' },
          ]}
        />
        <FilterChips
          label="Type"
          isLabelVisible
          collapseWhenNarrow
          value={filters.flexibility}
          onChange={(flexibility) => setFilter({ flexibility })}
          options={[
            { id: 'all', label: 'All' },
            { id: 'flexible', label: 'Flexible' },
            { id: 'mustHave', label: 'Must-have' },
          ]}
        />
      </ListFinder>
      <AllowanceManager
        onMoveFunding={() => {
          const current = Object.values(periodsById)
            .filter((row) => !row.deleted && row.status === 'open' && row.endDate >= today)
            .sort((a, b) => a.startDate.localeCompare(b.startDate))[0];
          if (!current)
            setFundingError(
              'Open your paycheck calendar and add a current or future paycheck first.',
            );
          else {
            setFundingError(null);
            setFundingPeriodId(current.id);
          }
        }}
        allowances={allowances}
        visibleIds={isNarrowed ? new Set(visible.map((allowance) => allowance.id)) : undefined}
        emptyState={
          <EmptyState
            title="No allowances match"
            message="Try a different search, or clear the filters."
          />
        }
        usedAllowanceIds={usedAllowanceIds}
        usualAmounts={usualAmounts}
        onAdd={(values) => void handleAdd(values)}
        onSave={(allowance, values) => void handleSave(allowance, values)}
        onSetArchived={(allowance, archived) =>
          void save({ ...allowance, archived, archivedOn: archived ? today : null })
        }
        onRemove={(allowance) => void remove(allowance.id)}
        onAddMiniBudget={(values) => void handleAddMiniBudget(values)}
        onOpen={(allowance) => navigate(`/allowances/${allowance.id}`)}
      />
      {fundingPeriodId && (
        <MoveAllowanceFundingSheet
          periodId={fundingPeriodId}
          today={today}
          onClose={() => setFundingPeriodId(null)}
        />
      )}
    </>
  );
}

export default AllowancesPage;
