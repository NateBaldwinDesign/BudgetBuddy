import { BottomSheet } from '../../components/BottomSheet';
import { useCategories } from '../../data/stores/entityStores';
import { saveBill } from '../../data/stores/billActions';
import { createId } from '../../functions/createId';
import type { PlainDate } from '../../functions/plainDate';
import { BillForm, type BillFormValues } from '../../patterns/BillForm';

export interface OneTimeBillSheetProps {
  isOpen: boolean;
  /** The due date the form starts with. */
  defaultDueDate: PlainDate;
  onClose: () => void;
}

/** Adds a bill that happens once, in a bottom sheet. */
export function OneTimeBillSheet({ isOpen, defaultDueDate, onClose }: OneTimeBillSheetProps) {
  const categories = useCategories();
  const add = (values: BillFormValues) => {
    onClose();
    void saveBill({ id: createId(), endDate: null, active: true, ...values });
  };
  return (
    <BottomSheet
      title="Add one-time bill"
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <BillForm
        isOneTime
        categories={categories}
        today={defaultDueDate}
        submitLabel="Add bill"
        onSubmit={add}
        onCancel={onClose}
      />
    </BottomSheet>
  );
}
