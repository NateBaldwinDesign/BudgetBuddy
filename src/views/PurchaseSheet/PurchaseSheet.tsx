import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BottomSheet } from '../../components/BottomSheet';
import type { Purchase } from '../../data/schemas';
import { useAllowances, usePurchasesStore } from '../../data/stores/entityStores';
import { removePurchase, savePurchase } from '../../data/stores/spendingActions';
import { listMerchants } from '../../functions/listMerchants';
import type { PlainDate } from '../../functions/plainDate';
import { sortAllowancesByUse } from '../../functions/sortAllowancesByUse';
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
  const allowances = useAllowances();
  const purchases = usePurchasesStore(useShallow((state) => Object.values(state.byId)));
  // Mini budgets get their own picker later; until then they can't take purchases.
  const ordered = useMemo(
    () =>
      sortAllowancesByUse(
        allowances.filter((allowance) => allowance.kind !== 'miniBudget'),
        purchases,
      ),
    [allowances, purchases],
  );
  const merchants = useMemo(() => listMerchants(purchases), [purchases]);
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
        allowances={ordered}
        merchants={merchants}
        today={today}
        errorMessage={problem}
        {...(purchase && {
          initialValues: {
            amountCents: purchase.amountCents,
            allowanceId: purchase.allowanceId,
            date: purchase.date,
            merchant: purchase.merchant,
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
