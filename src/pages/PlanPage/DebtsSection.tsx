import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { DebtCard } from '../../components/DebtCard';
import { EmptyState } from '../../components/EmptyState';
import type { Debt, EntityInput } from '../../data/schemas';
import { hasFutureUnpaidOccurrences } from '../../data/stores/billActions';
import { removeDebt, saveDebt } from '../../data/stores/debtActions';
import {
  useBillOccurrencesStore,
  useCategories,
  useDebtsStore,
} from '../../data/stores/entityStores';
import { createId } from '../../functions/createId';
import { estimatePayoff } from '../../functions/estimatePayoff';
import { todayPlainDate } from '../../functions/plainDate';
import { BillForm, type DebtFormValues } from '../../patterns/BillForm';

type Editing = { kind: 'new' } | { kind: 'edit'; debt: Debt } | null;

function useDebts(): Debt[] {
  return useDebtsStore(
    useShallow((state) =>
      Object.values(state.byId)
        .filter((debt) => !debt.deleted)
        .sort((a, b) => a.name.localeCompare(b.name)),
    ),
  );
}

/** Total paid so far toward each debt, by debt id. */
function usePaidByDebt(): Record<string, number> {
  return useBillOccurrencesStore(
    useShallow((state) => {
      const paid: Record<string, number> = {};
      for (const occurrence of Object.values(state.byId)) {
        if (occurrence.itemKind !== 'debt' || !occurrence.isPaid || occurrence.deleted) continue;
        paid[occurrence.itemId] =
          (paid[occurrence.itemId] ?? 0) +
          (occurrence.actualAmountCents ?? occurrence.plannedAmountCents);
      }
      return paid;
    }),
  );
}

const changesPayments = (debt: Debt, values: DebtFormValues) =>
  debt.name !== values.name ||
  debt.plannedPaymentCents !== values.plannedPaymentCents ||
  debt.categoryId !== values.categoryId ||
  JSON.stringify(debt.schedule) !== JSON.stringify(values.schedule);

/** Debts on the Plan page: balances, payoff estimates, and add / edit / delete. */
export function DebtsSection() {
  const debts = useDebts();
  const paidByDebt = usePaidByDebt();
  const categories = useCategories();
  const [editing, setEditing] = useState<Editing>(null);
  const [pending, setPending] = useState<EntityInput<'debts'> | null>(null);
  const today = todayPlainDate();
  const close = () => setEditing(null);

  const handleSubmit = (values: DebtFormValues) => {
    const base = editing?.kind === 'edit' ? editing.debt : undefined;
    const debt: EntityInput<'debts'> = {
      id: base?.id ?? createId(),
      endDate: base?.endDate ?? null,
      active: base?.active ?? true,
      ...values,
    };
    close();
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
    <section className="plan-page__section" aria-labelledby="debts-heading">
      <div className="plan-page__heading-row">
        <h2 id="debts-heading">Debts</h2>
        <Button variant="secondary" onPress={() => setEditing({ kind: 'new' })}>
          Add debt
        </Button>
      </div>
      {debts.length === 0 ? (
        <EmptyState
          title="No debts yet"
          message="Add loans and credit cards with their payment schedule. Budget Buddy tracks the balance as you pay."
        />
      ) : (
        <ul className="plan-page__list">
          {debts.map((debt) => (
            <DebtCard
              key={debt.id}
              name={debt.name}
              balanceCents={debt.balanceCents}
              aprPercent={debt.aprPercent}
              paidCents={paidByDebt[debt.id] ?? 0}
              payoff={estimatePayoff(debt, today)}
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
            categories={categories}
            today={today}
            initialValues={editing.kind === 'edit' ? editing.debt : undefined}
            submitLabel={editing.kind === 'edit' ? 'Save changes' : 'Add debt'}
            onSubmit={handleSubmit}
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
        <div className="plan-page__confirm">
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
