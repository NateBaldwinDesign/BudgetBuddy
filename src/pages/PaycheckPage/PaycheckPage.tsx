import { useEffect, useState } from 'react';
import { useLocation, useRoute } from 'wouter';
import { useShallow } from 'zustand/react/shallow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { ListRow } from '../../components/ListRow';
import { Badge } from '../../components/Badge';
import { PeriodSummary } from '../../components/PeriodSummary';
import { PeriodSwitcher } from '../../components/PeriodSwitcher';
import { Tabs } from '../../components/Tabs';
import type { IncomeEntry } from '../../data/schemas';
import { useIncomeEntriesStore, useMoneyLocationsStore } from '../../data/stores/entityStores';
import { addOneOffIncome } from '../../data/stores/payPeriodActions';
import { clearRequestedPeriod, peekRequestedPeriod } from '../../data/stores/requestedPeriod';
import { usePeriodChoice } from '../../data/stores/usePeriodChoice';
import { useCarryover } from '../../data/stores/carryoverActions';
import { usePeriodTotals } from '../../data/stores/usePeriodTotals';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import { INCOME_SOURCE_LABELS } from '../../functions/incomeSourceLabels';
import { todayPlainDate } from '../../functions/plainDate';
import { IncomeForm, type IncomeFormValues } from '../../patterns/IncomeForm';
import { AddMenu } from '../../views/AddMenu';
import { AllowancesTab } from '../../views/AllowancesTab';
import { PurchasesTab } from '../../views/PurchasesTab';
import { IncomePaymentSheet } from '../../views/IncomePaymentSheet';
import { BalanceCorrection } from './BalanceCorrection';
import { CarryoverSheet } from './CarryoverSheet';
import { PaycheckAlerts } from './PaycheckAlerts';
import { PeriodBills } from './PeriodBills';
import { PeriodSavings } from './PeriodSavings';
import './PaycheckPage.css';

function useIncomeForPeriod(periodId: string): IncomeEntry[] {
  return useIncomeEntriesStore(
    useShallow((state) =>
      Object.values(state.byId)
        .filter((entry) => !entry.deleted && entry.periodId === periodId)
        .sort((a, b) => a.date.localeCompare(b.date)),
    ),
  );
}

/** Balances saved with a past paycheck (e.g. from an old tab), largest first. */
function usePastBalances(periodId: string) {
  return useMoneyLocationsStore(
    useShallow((state) =>
      Object.values(state.byId)
        .filter((location) => !location.deleted && location.periodId === periodId)
        .sort((a, b) => b.balanceCents - a.balanceCents),
    ),
  );
}

const TAB_IDS = ['money-in', 'bills', 'allowances', 'purchases'] as const;
type TabId = (typeof TAB_IDS)[number];

/** Which tab an address opens; the old Spending address now opens Allowances. */
function tabFromAddress(tab: string | undefined): TabId {
  if (tab === 'spending') return 'allowances';
  return TAB_IDS.find((id) => id === tab) ?? 'bills';
}

const amountOf = (entry: IncomeEntry) => entry.actualCents ?? entry.expectedCents;

export function PaycheckPage() {
  const today = todayPlainDate();
  const [requestedId] = useState(peekRequestedPeriod);
  useEffect(() => clearRequestedPeriod(), []);
  const { periods, periodId, currentId, setChosenId } = usePeriodChoice(today, requestedId);
  const pastBalances = usePastBalances(periodId);
  const income = useIncomeForPeriod(periodId);
  const totals = usePeriodTotals(periodId);
  const carryover = useCarryover(periodId);
  const [isFixingCarryover, setIsFixingCarryover] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = income.find((entry) => entry.id === editingId) ?? null;
  const [isAdding, setIsAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);
  const [, params] = useRoute<{ tab?: string }>('/paycheck/:tab?');
  const [, navigate] = useLocation();
  const tab = tabFromAddress(params?.tab);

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
      <PaycheckAlerts periodId={periodId} isCurrent={periodId === currentId} today={today} />
      <PeriodSummary
        totals={totals}
        carryover={carryover}
        onFixCarryover={() => setIsFixingCarryover(true)}
      />
      {isFixingCarryover && (
        <CarryoverSheet
          periodId={periodId}
          carryover={carryover}
          onClose={() => setIsFixingCarryover(false)}
        />
      )}
      <BalanceCorrection periodId={periodId} />
      <Tabs
        label="Paycheck views"
        selectedId={tab}
        onChange={(id) =>
          navigate(id === 'bills' ? '/paycheck' : `/paycheck/${id}`, { replace: true })
        }
        items={[
          {
            id: 'money-in',
            label: 'Money in',
            content: (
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
                        subtitle={
                          <>
                            {`${formatShortDate(entry.date)} · ${INCOME_SOURCE_LABELS[entry.source]} `}
                            <Badge tone={entry.isReceived ? 'success' : 'neutral'}>
                              {entry.isReceived ? 'Received' : 'Expected'}
                            </Badge>
                          </>
                        }
                        end={formatMoney(amountOf(entry))}
                        onPress={() => setEditingId(entry.id)}
                      />
                    ))}
                  </ul>
                )}
                <Button variant="secondary" onPress={() => setIsAdding(true)}>
                  Add one-off income
                </Button>
                {pastBalances.length > 0 && (
                  <section
                    className="paycheck-page__section"
                    aria-labelledby="past-balances-heading"
                  >
                    <h3 id="past-balances-heading">Where our money was</h3>
                    <ul className="paycheck-page__list">
                      {pastBalances.map((location) => (
                        <ListRow
                          key={location.id}
                          title={location.nickname}
                          end={formatMoney(location.balanceCents)}
                        />
                      ))}
                    </ul>
                  </section>
                )}
              </section>
            ),
          },
          {
            id: 'bills',
            label: 'Bills',
            content: (
              <>
                <PeriodBills periodId={periodId} periods={periods} today={today} />
                <PeriodSavings periodId={periodId} today={today} />
              </>
            ),
          },
          {
            id: 'allowances',
            label: 'Allowances',
            content: (
              <AllowancesTab
                periodId={periodId}
                periodLabel={period ? formatShortDate(period.startDate) : ''}
                today={today}
              />
            ),
          },
          {
            id: 'purchases',
            label: 'Purchases',
            content: <PurchasesTab periodId={periodId} today={today} />,
          },
        ]}
      />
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
      <AddMenu periodId={periodId} today={today} onAddMoneyIn={() => setIsAdding(true)} />
    </>
  );
}

export default PaycheckPage;
