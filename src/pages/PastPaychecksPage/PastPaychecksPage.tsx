import { useMemo } from 'react';
import { Link, useLocation } from 'wouter';
import { EmptyState } from '../../components/EmptyState';
import { ListRow } from '../../components/ListRow';
import {
  useBillOccurrencesStore,
  useIncomeEntriesStore,
  usePayPeriodsStore,
} from '../../data/stores/entityStores';
import { listVisible } from '../../data/stores/listPeriods';
import { requestPeriod } from '../../data/stores/requestedPeriod';
import { formatMoney } from '../../functions/formatMoney';
import { formatDateRange } from '../../functions/formatShortDate';
import { todayPlainDate } from '../../functions/plainDate';
import './PastPaychecksPage.css';

interface PastPaycheckRow {
  id: string;
  title: string;
  subtitle: string;
}

function usePastPaycheckRows(today: string): PastPaycheckRow[] {
  const periodsById = usePayPeriodsStore((state) => state.byId);
  const occurrencesById = useBillOccurrencesStore((state) => state.byId);
  const incomeById = useIncomeEntriesStore((state) => state.byId);
  return useMemo(() => {
    const occurrences = listVisible(occurrencesById);
    const income = listVisible(incomeById);
    return listVisible(periodsById)
      .filter((period) => period.endDate < today)
      .sort((a, b) => b.startDate.localeCompare(a.startDate))
      .map((period) => {
        const bills = occurrences.filter((occurrence) => occurrence.periodId === period.id);
        const moneyIn = income
          .filter((entry) => entry.periodId === period.id)
          .reduce((sum, entry) => sum + (entry.actualCents ?? entry.expectedCents), 0);
        const billsTotal = bills.reduce(
          (sum, bill) =>
            bill.plannedPayoff ? sum : sum + (bill.actualAmountCents ?? bill.plannedAmountCents),
          0,
        );
        const paid = bills.filter((bill) => bill.isPaid).length;
        const billText =
          bills.length === 0
            ? 'No bills'
            : `Bills ${formatMoney(billsTotal)} · ${paid} of ${bills.length} paid`;
        return {
          id: period.id,
          title: formatDateRange(period.startDate, period.endDate),
          subtitle: `Money in ${formatMoney(moneyIn)} · ${billText}`,
        };
      });
  }, [periodsById, occurrencesById, incomeById, today]);
}

/** Paychecks that have ended, newest first, to look back on (and check old tabs came in right). */
export function PastPaychecksPage() {
  const rows = usePastPaycheckRows(todayPlainDate());
  const [, navigate] = useLocation();
  const open = (periodId: string) => {
    requestPeriod(periodId);
    navigate('/paycheck');
  };

  return (
    <>
      <Link href="/more">← More</Link>
      <h1>Past paychecks</h1>
      <p>Open one to see its bills, spending, and money in, just as it was.</p>
      <Link href="/more/past-paychecks/import">Bring in old pay-period tabs</Link>
      {rows.length === 0 ? (
        <EmptyState
          title="No past paychecks yet"
          message="Paychecks show up here once they end. You can also bring in your old tabs."
        />
      ) : (
        <ul className="past-paychecks-page__list" aria-label="Past paychecks">
          {rows.map((row) => (
            <ListRow
              key={row.id}
              title={row.title}
              subtitle={row.subtitle}
              onPress={() => open(row.id)}
            />
          ))}
        </ul>
      )}
    </>
  );
}

export default PastPaychecksPage;
