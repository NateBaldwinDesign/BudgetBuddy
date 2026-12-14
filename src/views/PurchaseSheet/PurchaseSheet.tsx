import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BottomSheet } from '../../components/BottomSheet';
import type { Purchase } from '../../data/schemas';
import {
  useAllowances,
  useAllowancesStore,
  useMiniBudgetGroupsStore,
  useMiniBudgetLinesStore,
  usePurchasesStore,
} from '../../data/stores/entityStores';
import { removePurchase, savePurchase } from '../../data/stores/spendingActions';
import { listMerchants } from '../../functions/listMerchants';
import type { PlainDate } from '../../functions/plainDate';
import { sortAllowancesByUse } from '../../functions/sortAllowancesByUse';
import {
  PurchaseForm,
  type PurchaseFormMiniBudget,
  type PurchaseFormValues,
} from '../../patterns/PurchaseForm';

export interface PurchaseSheetProps {
  isOpen: boolean;
  /** The purchase to edit, or null to log a new one. */
  purchase: Purchase | null;
  /** Starting values for a new purchase, e.g. from a bank file. */
  draft?: Pick<PurchaseFormValues, 'amountCents' | 'date' | 'merchant'>;
  today: PlainDate;
  onClose: () => void;
}

/** Log a new purchase or edit one, in a bottom sheet. */
export function PurchaseSheet({ isOpen, purchase, draft, today, onClose }: PurchaseSheetProps) {
  const allowances = useAllowances();
  const purchases = usePurchasesStore(useShallow((state) => Object.values(state.byId)));
  const allAllowances = useAllowancesStore(useShallow((state) => Object.values(state.byId)));
  const groups = useMiniBudgetGroupsStore(useShallow((state) => Object.values(state.byId)));
  const lines = useMiniBudgetLinesStore(useShallow((state) => Object.values(state.byId)));
  const miniBudgets = useMemo<PurchaseFormMiniBudget[]>(
    () =>
      allAllowances
        .filter(
          (allowance) =>
            allowance.kind === 'miniBudget' &&
            !allowance.deleted &&
            (!allowance.archived || allowance.id === purchase?.allowanceId),
        )
        .map((budget) => {
          const budgetGroups = groups
            .filter((group) => group.allowanceId === budget.id && !group.deleted)
            .sort((a, b) => a.sortOrder - b.sortOrder);
          return {
            id: budget.id,
            name: budget.name,
            startDate: budget.startDate,
            endDate: budget.endDate,
            lines: budgetGroups.flatMap((group) =>
              lines
                .filter((line) => line.groupId === group.id && !line.deleted)
                .sort((a, b) => a.sortOrder - b.sortOrder)
                .map((line) => ({ id: line.id, label: `${group.name} · ${line.name}` })),
            ),
          };
        }),
    [allAllowances, groups, lines, purchase?.allowanceId],
  );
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
        key={
          purchase?.id ??
          (draft ? `draft-${draft.date}-${draft.amountCents}-${draft.merchant}` : 'new')
        }
        allowances={ordered}
        merchants={merchants}
        miniBudgets={miniBudgets}
        today={today}
        errorMessage={problem}
        {...(!purchase && draft && { initialValues: draft })}
        {...(purchase && {
          initialValues: {
            amountCents: purchase.amountCents,
            allowanceId: purchase.allowanceId,
            ...(miniBudgets.some((budget) => budget.id === purchase.allowanceId) && {
              miniBudgetLineId: purchase.miniBudgetLineId,
            }),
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
