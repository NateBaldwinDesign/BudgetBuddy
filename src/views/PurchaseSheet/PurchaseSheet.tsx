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
  useSavingsGoalsStore,
} from '../../data/stores/entityStores';
import { saveSavingsTransfer } from '../../data/stores/savingsActions';
import { removePurchase, savePurchase, saveSplitPurchase } from '../../data/stores/spendingActions';
import { listMerchants } from '../../functions/listMerchants';
import { formatMoney } from '../../functions/formatMoney';
import type { PlainDate } from '../../functions/plainDate';
import { sortAllowancesByUse } from '../../functions/sortAllowancesByUse';
import {
  PurchaseForm,
  type PurchaseFormMiniBudget,
  type PurchaseFormValues,
  type SavingsTransferFormValues,
} from '../../patterns/PurchaseForm';

export interface PurchaseSheetProps {
  isOpen: boolean;
  /** The purchase to edit, or null to log a new one. */
  purchase: Purchase | null;
  /** Starting values for a new purchase, e.g. from a bank file. */
  draft?: Pick<PurchaseFormValues, 'amountCents' | 'date' | 'merchant'>;
  /** Proposed total when reviewing an existing purchase against a bank charge. Saves only on submit. */
  bankAmountCents?: number;
  /** For a new entry: start as a purchase (default) or a transfer to savings. */
  initialKind?: 'purchase' | 'savings';
  today: PlainDate;
  onClose: () => void;
}

/** Log a new purchase or edit one, in a bottom sheet. */
export function PurchaseSheet({
  isOpen,
  purchase,
  draft,
  bankAmountCents,
  initialKind = 'purchase',
  today,
  onClose,
}: PurchaseSheetProps) {
  const allowances = useAllowances();
  const purchases = usePurchasesStore(useShallow((state) => Object.values(state.byId)));
  const allAllowances = useAllowancesStore(useShallow((state) => Object.values(state.byId)));
  const groups = useMiniBudgetGroupsStore(useShallow((state) => Object.values(state.byId)));
  const lines = useMiniBudgetLinesStore(useShallow((state) => Object.values(state.byId)));
  const savingsGoals = useSavingsGoalsStore(
    useShallow((state) => Object.values(state.byId).filter((goal) => !goal.deleted)),
  );
  const savingsGoalsStatus = useSavingsGoalsStore((state) => state.status);
  // Every part of the purchase being edited (just the one when it isn't split).
  const parts = useMemo(
    () =>
      purchase?.splitId
        ? purchases.filter((part) => part.splitId === purchase.splitId && !part.deleted)
        : purchase
          ? [purchase]
          : [],
    [purchase, purchases],
  );
  const miniBudgets = useMemo<PurchaseFormMiniBudget[]>(() => {
    const usedAllowanceIds = new Set(parts.map((part) => part.allowanceId));
    return allAllowances
      .filter(
        (allowance) =>
          allowance.kind === 'miniBudget' &&
          !allowance.deleted &&
          (!allowance.archived || usedAllowanceIds.has(allowance.id)),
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
      });
  }, [allAllowances, groups, lines, parts]);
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
  const [isSaving, setIsSaving] = useState(false);
  const previousAmountCents = parts.reduce((sum, part) => sum + part.amountCents, 0);

  const close = () => {
    setProblem(null);
    onClose();
  };

  const isMiniBudget = (allowanceId: string | null) =>
    miniBudgets.some((budget) => budget.id === allowanceId);

  const handleSubmit = async ({ splitParts, ...values }: PurchaseFormValues) => {
    const result =
      splitParts || purchase?.splitId
        ? await saveSplitPurchase({
            ids: parts.map((part) => part.id),
            parts: splitParts ?? [values],
            date: values.date,
            merchant: values.merchant,
            note: values.note,
          })
        : await savePurchase({ id: purchase?.id, ...values });
    setProblem(result);
    if (!result) close();
  };

  const handleDelete = async () => {
    for (const part of parts) await removePurchase(part.id);
    close();
  };

  const handleTransferSubmit = async (values: SavingsTransferFormValues) => {
    if (isSaving) return;
    setIsSaving(true);
    setProblem(null);
    try {
      const result = await saveSavingsTransfer(values);
      setProblem(result);
      if (!result) close();
    } catch (error) {
      setProblem(
        `Could not save this transfer. ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <BottomSheet
      title={purchase ? 'Edit purchase' : 'Log a purchase'}
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open && !isSaving) close();
      }}
    >
      {purchase && bankAmountCents !== undefined && (
        <p>
          Bank amount: {formatMoney(bankAmountCents)}. Previously entered:{' '}
          {formatMoney(previousAmountCents)}. Review and save to update this purchase.
          {parts.length > 1 && ' The difference goes to the last part unless you adjust the split.'}
        </p>
      )}
      <PurchaseForm
        key={
          (purchase ? `${purchase.id}-${bankAmountCents ?? 'edit'}` : undefined) ??
          (draft
            ? `draft-${draft.date}-${draft.amountCents}-${draft.merchant}`
            : `new-${initialKind}`)
        }
        allowances={ordered}
        merchants={merchants}
        miniBudgets={miniBudgets}
        savingsGoals={savingsGoals}
        savingsGoalsStatus={
          savingsGoalsStatus === 'idle' || savingsGoalsStatus === 'loading'
            ? 'loading'
            : savingsGoalsStatus
        }
        onRetrySavingsGoals={() => void useSavingsGoalsStore.getState().load()}
        {...(!purchase && {
          initialEntryKind: initialKind,
          onTransferSubmit: (values: SavingsTransferFormValues) =>
            void handleTransferSubmit(values),
        })}
        isSaving={isSaving}
        today={today}
        errorMessage={problem}
        {...(!purchase && draft && { initialValues: draft })}
        {...(purchase && {
          initialValues: {
            amountCents: bankAmountCents ?? previousAmountCents,
            allowanceId: parts.length > 1 ? null : purchase.allowanceId,
            ...(parts.length > 1
              ? {
                  splitParts: parts.map((part) => ({
                    amountCents: part.amountCents,
                    allowanceId: part.allowanceId,
                    ...(isMiniBudget(part.allowanceId) && {
                      miniBudgetLineId: part.miniBudgetLineId,
                    }),
                  })),
                }
              : isMiniBudget(purchase.allowanceId) && {
                  miniBudgetLineId: purchase.miniBudgetLineId,
                }),
            date: purchase.date,
            merchant: purchase.merchant,
            note: purchase.note,
          },
          onDelete: () => void handleDelete(),
        })}
        onSubmit={(values) => void handleSubmit(values)}
        onCancel={close}
      />
    </BottomSheet>
  );
}
