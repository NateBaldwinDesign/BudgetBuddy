import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { DebtCard } from '../../components/DebtCard';
import { EmptyState } from '../../components/EmptyState';
import type { Debt, EntityInput } from '../../data/schemas';
import { hasFutureUnpaidOccurrences } from '../../data/stores/billActions';
import { removeDebt, saveDebt } from '../../data/stores/debtActions';
import { ensureDebtsCategory } from '../../data/stores/categoryActions';
import { useDebts, usePaidByDebt } from '../../data/stores/useDebts';
import { createId } from '../../functions/createId';
import { estimatePayoff } from '../../functions/estimatePayoff';
import { todayPlainDate } from '../../functions/plainDate';
import {
  ScheduledItemFinder,
  useScheduledItemFinder,
} from '../../patterns/ScheduledItemFilterControls';
import { BillForm, type DebtFormValues } from '../../patterns/BillForm';

type Editing = { kind: 'new' } | { kind: 'edit'; debt: Debt } | null;

const changesPayments = (debt: Debt, values: DebtFormValues) =>
  debt.name !== values.name ||
  debt.plannedPaymentCents !== values.plannedPaymentCents ||
  JSON.stringify(debt.schedule) !== JSON.stringify(values.schedule);

/** Debts: balances, payoff estimates, and add / edit / delete. */
export function DebtsSection() {
  const debts = useDebts();
  const paidByDebt = usePaidByDebt();
  const finder = useScheduledItemFinder(debts, []);
  const [editing, setEditing] = useState<Editing>(null);
  const [pending, setPending] = useState<EntityInput<'debts'> | null>(null);
  const today = todayPlainDate();
  const close = () => setEditing(null);

  const handleSubmit = async (values: DebtFormValues) => {
    const base = editing?.kind === 'edit' ? editing.debt : undefined;
    close();
    const debt: EntityInput<'debts'> = {
      id: base?.id ?? createId(),
      endDate: base?.endDate ?? null,
      active: base?.active ?? true,
      categoryId: base?.categoryId ?? (await ensureDebtsCategory()),
      ...values,
    };
    if (base && changesPayments(base, values) && hasFutureUnpaidOccurrences(base.id)) {
      setPending(debt);
      return;
    }
    void saveDebt(debt);
  };

  const finishPending = (updateFuture: boolean) => {
    if (pending) void saveDebt(pending, { updateFuture });
    setPending(null);
  };

  return (
    <section className="debts-page__section" aria-labelledby="debts-heading">
      <div className="debts-page__heading-row">
        <h2 id="debts-heading">Loans and credit cards</h2>
        <Button variant="secondary" onPress={() => setEditing({ kind: 'new' })}>
          Add debt
        </Button>
      </div>
      {debts.length > 0 && (
        <ScheduledItemFinder finder={finder} searchLabel="Search debts" showCategory={false} />
      )}
      {debts.length === 0 ? (
        <EmptyState
          title="No debts yet"
          message="Add loans and credit cards with their payment schedule. Budget Buddy tracks the balance as you pay."
        />
      ) : finder.shown.length === 0 ? (
        <EmptyState
          title="No debts match"
          message="Try a different search, or clear the filters."
        />
      ) : (
        <ul className="debts-page__list">
          {finder.shown.map((debt) => (
            <DebtCard
              key={debt.id}
              name={debt.name}
              balanceCents={debt.balanceCents}
              aprPercent={debt.aprPercent}
              paidCents={paidByDebt[debt.id] ?? 0}
              payoff={estimatePayoff(debt, today)}
              paymentCents={debt.plannedPaymentCents}
              schedule={debt.schedule}
              href={`/debts/${debt.id}`}
              onEdit={() => setEditing({ kind: 'edit', debt })}
            />
          ))}
        </ul>
      )}
      <BottomSheet
        title={editing?.kind === 'edit' ? 'Edit debt' : 'Add debt'}
        isOpen={editing !== null}
        onOpenChange={(isOpen) => !isOpen && close()}
      >
        {editing && (
          <BillForm
            kind="debt"
            today={today}
            initialValues={editing.kind === 'edit' ? editing.debt : undefined}
            submitLabel={editing.kind === 'edit' ? 'Save changes' : 'Add debt'}
            onSubmit={(values) => void handleSubmit(values)}
            onCancel={close}
            onDelete={
              editing.kind === 'edit'
                ? () => {
                    void removeDebt(editing.debt.id);
                    close();
                  }
                : undefined
            }
          />
        )}
      </BottomSheet>
      <BottomSheet
        title="Update future unpaid payments?"
        isOpen={pending !== null}
        onOpenChange={(isOpen) => !isOpen && setPending(null)}
      >
        <div className="debts-page__confirm">
          <p>
            Upcoming {pending?.name} payments that aren’t paid yet can follow these changes. Paid
            payments and ones you moved never change.
          </p>
          <Button variant="primary" isFullWidth onPress={() => finishPending(true)}>
            Update future payments
          </Button>
          <Button variant="secondary" isFullWidth onPress={() => finishPending(false)}>
            Keep them as they are
          </Button>
        </div>
      </BottomSheet>
    </section>
  );
}
