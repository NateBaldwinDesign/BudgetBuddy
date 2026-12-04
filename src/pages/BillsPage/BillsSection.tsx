import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { ListRow } from '../../components/ListRow';
import type { Bill, EntityInput } from '../../data/schemas';
import { hasFutureUnpaidOccurrences, removeBill, saveBill } from '../../data/stores/billActions';
import { useBillsStore, useCategories } from '../../data/stores/entityStores';
import { isHistoryId } from '../../data/stores/pastPaycheckActions';
import { createId } from '../../functions/createId';
import { describeSchedule } from '../../functions/describeSchedule';
import { formatMoney } from '../../functions/formatMoney';
import { todayPlainDate } from '../../functions/plainDate';
import {
  ScheduledItemFinder,
  useScheduledItemFinder,
} from '../../patterns/ScheduledItemFilterControls';
import { BillForm, type BillFormValues } from '../../patterns/BillForm';

type Editing = { kind: 'new' } | { kind: 'edit'; bill: Bill } | null;

function useBills(): Bill[] {
  return useBillsStore(
    useShallow((state) =>
      Object.values(state.byId)
        .filter((bill) => !bill.deleted && !isHistoryId(bill.id))
        .sort((a, b) => a.name.localeCompare(b.name)),
    ),
  );
}

const changesDueDates = (bill: Bill, values: BillFormValues) =>
  bill.name !== values.name ||
  bill.amountCents !== values.amountCents ||
  bill.categoryId !== values.categoryId ||
  JSON.stringify(bill.schedule) !== JSON.stringify(values.schedule);

/** Bills and planned expenses on the Bills page: list, add, edit, and delete. */
export function BillsSection() {
  const bills = useBills();
  const categories = useCategories();
  const finder = useScheduledItemFinder(bills, categories);
  const [editing, setEditing] = useState<Editing>(null);
  const [pending, setPending] = useState<EntityInput<'bills'> | null>(null);
  const today = todayPlainDate();
  const categoryName = (id: string) => categories.find((category) => category.id === id)?.name;
  const close = () => setEditing(null);

  const handleSubmit = (values: BillFormValues) => {
    const base = editing?.kind === 'edit' ? editing.bill : undefined;
    const bill: EntityInput<'bills'> = {
      id: base?.id ?? createId(),
      endDate: base?.endDate ?? null,
      active: base?.active ?? true,
      ...values,
    };
    close();
    if (base && changesDueDates(base, values) && hasFutureUnpaidOccurrences(base.id)) {
      setPending(bill);
      return;
    }
    void saveBill(bill);
  };

  const finishPending = (updateFuture: boolean) => {
    if (pending) void saveBill(pending, { updateFuture });
    setPending(null);
  };

  return (
    <section className="bills-page__section" aria-labelledby="bills-heading">
      <div className="bills-page__heading-row">
        <h2 id="bills-heading">Bills</h2>
        <Button variant="secondary" onPress={() => setEditing({ kind: 'new' })}>
          Add bill
        </Button>
      </div>
      {bills.length > 0 && (
        <ScheduledItemFinder finder={finder} searchLabel="Search bills" showType />
      )}
      {bills.length === 0 ? (
        <EmptyState
          title="No bills yet"
          message="Add each bill once with its schedule, and it shows up in every pay period."
        />
      ) : finder.shown.length === 0 ? (
        <EmptyState
          title="No bills match"
          message="Try a different search, or clear the filters."
        />
      ) : (
        <ul className="bills-page__list">
          {finder.shown.map((bill) => (
            <ListRow
              key={bill.id}
              title={bill.name}
              subtitle={[
                bill.type === 'plannedExpense' ? 'Planned expense' : categoryName(bill.categoryId),
                describeSchedule(bill.schedule),
                bill.autoPay ? 'Auto-pay' : undefined,
              ]
                .filter(Boolean)
                .join(' · ')}
              end={(bill.amountKind === 'estimated' ? '≈ ' : '') + formatMoney(bill.amountCents)}
              onPress={() => setEditing({ kind: 'edit', bill })}
            />
          ))}
        </ul>
      )}
      <BottomSheet
        title={editing?.kind === 'edit' ? 'Edit bill' : 'Add bill'}
        isOpen={editing !== null}
        onOpenChange={(isOpen) => !isOpen && close()}
      >
        {editing && (
          <BillForm
            categories={categories}
            today={today}
            initialValues={editing.kind === 'edit' ? editing.bill : undefined}
            submitLabel={editing.kind === 'edit' ? 'Save changes' : 'Add bill'}
            onSubmit={handleSubmit}
            onCancel={close}
            onDelete={
              editing.kind === 'edit'
                ? () => {
                    void removeBill(editing.bill.id);
                    close();
                  }
                : undefined
            }
          />
        )}
      </BottomSheet>
      <BottomSheet
        title="Update future unpaid bills?"
        isOpen={pending !== null}
        onOpenChange={(isOpen) => !isOpen && setPending(null)}
      >
        <div className="bills-page__confirm">
          <p>
            Upcoming {pending?.name} bills that aren’t paid yet can follow these changes. Paid bills
            and ones you moved never change.
          </p>
          <Button variant="primary" isFullWidth onPress={() => finishPending(true)}>
            Update future bills
          </Button>
          <Button variant="secondary" isFullWidth onPress={() => finishPending(false)}>
            Keep them as they are
          </Button>
        </div>
      </BottomSheet>
    </section>
  );
}
