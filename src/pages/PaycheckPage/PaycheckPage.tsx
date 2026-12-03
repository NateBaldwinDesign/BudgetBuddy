import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { ListRow } from '../../components/ListRow';
import { PeriodSummary } from '../../components/PeriodSummary';
import { PeriodSwitcher } from '../../components/PeriodSwitcher';
import type { IncomeEntry } from '../../data/schemas';
import { useIncomeEntriesStore, usePayPeriodsStore } from '../../data/stores/entityStores';
import { addOneOffIncome } from '../../data/stores/payPeriodActions';
import { usePeriodTotals } from '../../data/stores/usePeriodTotals';
import { findPeriodForDate } from '../../functions/findPeriodForDate';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import { INCOME_SOURCE_LABELS } from '../../functions/incomeSourceLabels';
import { todayPlainDate } from '../../functions/plainDate';
import { IncomeForm, type IncomeFormValues } from '../../patterns/IncomeForm';
import { IncomePaymentSheet } from './IncomePaymentSheet';
import { PeriodBills } from './PeriodBills';
import './PaycheckPage.css';

function usePeriods() {
  return usePayPeriodsStore(
    useShallow((state) =>
      Object.values(state.byId)
        .filter((period) => !period.deleted)
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    ),
  );
}

function useIncomeForPeriod(periodId: string): IncomeEntry[] {
  return useIncomeEntriesStore(
    useShallow((state) =>
      Object.values(state.byId)
        .filter((entry) => !entry.deleted && entry.periodId === periodId)
        .sort((a, b) => a.date.localeCompare(b.date)),
    ),
  );
}

const amountOf = (entry: IncomeEntry) => entry.actualCents ?? entry.expectedCents;

export function PaycheckPage() {
  const today = todayPlainDate();
  const periods = usePeriods();
  const currentId = useMemo(() => findPeriodForDate(today, periods)?.id, [today, periods]);
  const [chosenId, setChosenId] = useState<string | null>(null);
  const periodId = chosenId ?? currentId ?? periods[0]?.id ?? '';
  const income = useIncomeForPeriod(periodId);
  const totals = usePeriodTotals(periodId);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = income.find((entry) => entry.id === editingId) ?? null;
  const [isAdding, setIsAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  if (periods.length === 0) {
    return (
      <>
        <h1>This paycheck</h1>
        <EmptyState
          title="No pay periods yet"
          message="They’ll appear here after your budget finishes syncing."
        />
      </>
    );
  }

  const handleAdd = async (values: IncomeFormValues) => {
    const problem = await addOneOffIncome({
      name: values.name,
      source: values.source,
      date: values.date,
      amountCents: values.amountCents,
      notes: values.notes,
    });
    setAddError(problem);
    if (!problem) setIsAdding(false);
  };

  const total = income.reduce((sum, entry) => sum + amountOf(entry), 0);
  const period = periods.find((item) => item.id === periodId);

  return (
    <>
      <h1 className="visually-hidden">This paycheck</h1>
      <PeriodSwitcher
        periods={periods}
        value={periodId}
        currentId={currentId}
        onChange={setChosenId}
      />
      <PeriodSummary totals={totals} />
      <section className="paycheck-page__section" aria-labelledby="money-in-heading">
        <div className="paycheck-page__heading-row">
          <h2 id="money-in-heading">Money in</h2>
          <span className="paycheck-page__total">{formatMoney(total)}</span>
        </div>
        {income.length === 0 ? (
          <EmptyState title="No income in this pay period" />
        ) : (
          <ul className="paycheck-page__list">
            {income.map((entry) => (
              <ListRow
                key={entry.id}
                title={entry.name}
                subtitle={`${formatShortDate(entry.date)} · ${INCOME_SOURCE_LABELS[entry.source]}${entry.isReceived ? ' · Received' : ''}`}
                end={formatMoney(amountOf(entry))}
                onPress={() => setEditingId(entry.id)}
              />
            ))}
          </ul>
        )}
        <Button variant="secondary" onPress={() => setIsAdding(true)}>
          Add one-off income
        </Button>
      </section>
      <PeriodBills periodId={periodId} periods={periods} today={today} />
      <IncomePaymentSheet entry={editing} onClose={() => setEditingId(null)} />
      <BottomSheet
        title="Add one-off income"
        isOpen={isAdding}
        onOpenChange={(isOpen) => {
          setIsAdding(isOpen);
          setAddError(null);
        }}
      >
        {addError && (
          <p className="paycheck-page__error" role="alert">
            {addError}
          </p>
        )}
        <IncomeForm
          mode="oneOff"
          today={
            period && today >= period.startDate && today <= period.endDate
              ? today
              : (period?.startDate ?? today)
          }
          submitLabel="Add income"
          onSubmit={(values) => void handleAdd(values)}
          onCancel={() => setIsAdding(false)}
        />
      </BottomSheet>
    </>
  );
}

export default PaycheckPage;
