import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BottomSheet } from '../../components/BottomSheet';
import type { Purchase } from '../../data/schemas';
import { useCategories, usePurchasesStore } from '../../data/stores/entityStores';
import { removePurchase, savePurchase } from '../../data/stores/spendingActions';
import type { PlainDate } from '../../functions/plainDate';
import { sortCategoriesByUse } from '../../functions/sortCategoriesByUse';
import { PurchaseForm, type PurchaseFormValues } from '../../patterns/PurchaseForm';

export interface PurchaseSheetProps {
  isOpen: boolean;
  /** The purchase to edit, or null to log a new one. */
  purchase: Purchase | null;
  today: PlainDate;
  onClose: () => void;
}

/** Log a new purchase or edit one, in a bottom sheet. */
export function PurchaseSheet({ isOpen, purchase, today, onClose }: PurchaseSheetProps) {
  const categories = useCategories();
  const purchases = usePurchasesStore(useShallow((state) => Object.values(state.byId)));
  const ordered = useMemo(
    () => sortCategoriesByUse(categories, purchases),
    [categories, purchases],
  );
  const [problem, setProblem] = useState<string | null>(null);

  const close = () => {
    setProblem(null);
    onClose();
  };

  const handleSubmit = async (values: PurchaseFormValues) => {
    const result = await savePurchase({ id: purchase?.id, ...values });
    setProblem(result);
    if (!result) close();
  };

  const handleDelete = async (id: string) => {
    await removePurchase(id);
    close();
  };

  return (
    <BottomSheet
      title={purchase ? 'Edit purchase' : 'Log a purchase'}
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <PurchaseForm
        key={purchase?.id ?? 'new'}
        categories={ordered}
        today={today}
        errorMessage={problem}
        {...(purchase && {
          initialValues: {
            amountCents: purchase.amountCents,
            categoryId: purchase.categoryId,
            date: purchase.date,
            note: purchase.note,
          },
          onDelete: () => void handleDelete(purchase.id),
        })}
        onSubmit={(values) => void handleSubmit(values)}
        onCancel={close}
      />
    </BottomSheet>
  );
}
