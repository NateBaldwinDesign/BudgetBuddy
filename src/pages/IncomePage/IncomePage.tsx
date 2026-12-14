import { useState } from 'react';
import { Link } from 'wouter';
import { useShallow } from 'zustand/react/shallow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { ListRow } from '../../components/ListRow';
import type { IncomeSource } from '../../data/schemas';
import { useIncomeSourcesStore } from '../../data/stores/entityStores';
import { removeIncomeSource, saveIncomeSource } from '../../data/stores/payPeriodActions';
import { createId } from '../../functions/createId';
import { describeSchedule } from '../../functions/describeSchedule';
import { formatMoney } from '../../functions/formatMoney';
import { INCOME_SOURCE_LABELS } from '../../functions/incomeSourceLabels';
import { todayPlainDate } from '../../functions/plainDate';
import { IncomeForm, type IncomeFormValues } from '../../patterns/IncomeForm';
import './IncomePage.css';

type Editing = { kind: 'new' } | { kind: 'edit'; source: IncomeSource } | null;

function useIncomeSources(): IncomeSource[] {
  return useIncomeSourcesStore(
    useShallow((state) =>
      Object.values(state.byId)
        .filter((source) => !source.deleted)
        .sort((a, b) => a.name.localeCompare(b.name)),
    ),
  );
}

/** Money coming in: list, add, edit, and delete recurring and one-off income. */
export function IncomePage() {
  const sources = useIncomeSources();
  const [editing, setEditing] = useState<Editing>(null);
  const today = todayPlainDate();
  const close = () => setEditing(null);

  const handleSubmit = (values: IncomeFormValues) => {
    const base = editing?.kind === 'edit' ? editing.source : undefined;
    void saveIncomeSource({
      id: base?.id ?? createId(),
      name: values.name,
      source: values.source,
      amountCents: values.amountCents,
      schedule: values.schedule,
      endDate: base?.endDate ?? null,
      notes: values.notes,
      active: base?.active ?? true,
    });
    close();
  };

  return (
    <>
      <Link href="/more">← More</Link>
      <div className="income-page__heading-row">
        <h1>Income</h1>
        <Button variant="secondary" onPress={() => setEditing({ kind: 'new' })}>
          Add income
        </Button>
      </div>
      <p>Add each paycheck once, and Budget Buddy fills in every payday.</p>
      {sources.length === 0 ? (
        <EmptyState
          title="No income yet"
          message="Add your paycheck once and Budget Buddy fills in every payday."
        />
      ) : (
        <ul className="income-page__list">
          {sources.map((source) => (
            <ListRow
              key={source.id}
              title={source.name}
              subtitle={`${INCOME_SOURCE_LABELS[source.source]} · ${describeSchedule(source.schedule)}`}
              end={formatMoney(source.amountCents)}
              onPress={() => setEditing({ kind: 'edit', source })}
            />
          ))}
        </ul>
      )}
      <BottomSheet
        title={editing?.kind === 'edit' ? 'Edit income' : 'Add income'}
        isOpen={editing !== null}
        onOpenChange={(isOpen) => !isOpen && close()}
      >
        {editing && (
          <IncomeForm
            mode="recurring"
            today={today}
            initialValues={editing.kind === 'edit' ? editing.source : undefined}
            submitLabel={editing.kind === 'edit' ? 'Save changes' : 'Add income'}
            onSubmit={handleSubmit}
            onCancel={close}
            onDelete={
              editing.kind === 'edit'
                ? () => {
                    void removeIncomeSource(editing.source.id);
                    close();
                  }
                : undefined
            }
          />
        )}
      </BottomSheet>
    </>
  );
}

export default IncomePage;
