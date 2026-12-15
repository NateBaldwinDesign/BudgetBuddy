import { useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import {
  usePayPeriodsStore,
  useSavingsActivityStore,
  useSavingsGoalsStore,
  useSavingsPlansStore,
} from '../../data/stores/entityStores';
import { removeSavingsPlan, saveSavingsPlan } from '../../data/stores/savingsActions';
import { goalPaymentId } from '../../functions/planGoalSavings';
import type { PlainDate } from '../../functions/plainDate';
import { SavingsForm, type SavingsFormValues } from '../../patterns/SavingsForm';

export interface SavingsSheetProps {
  goalId: string;
  periodId: string;
  planId?: string;
  amountCents: number;
  today: PlainDate;
  onClose: () => void;
}

export function SavingsSheet({
  goalId,
  periodId,
  planId,
  amountCents,
  today,
  onClose,
}: SavingsSheetProps) {
  const id = planId ?? goalPaymentId(goalId, periodId);
  const plan = useSavingsPlansStore((state) => state.byId[id]);
  const activity = useSavingsActivityStore((state) => state.byId[id]);
  const recordedCents = activity && !activity.deleted ? activity.amountCents : 0;
  const goals = useSavingsGoalsStore(
    useShallow((state) => Object.values(state.byId).filter((goal) => !goal.deleted)),
  );
  const status = useSavingsGoalsStore((state) => state.status);
  const period = usePayPeriodsStore((state) => state.byId[periodId]);
  const [problem, setProblem] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmation, setConfirmation] = useState<'remove' | 'reverse' | null>(null);
  const date =
    plan?.date ??
    (period && (today < period.startDate || today > period.endDate) ? period.startDate : today);
  const values: SavingsFormValues = {
    goalId,
    amountCents: plan?.amountCents ?? amountCents,
    date,
    note: plan?.note ?? '',
    isTransferred: plan?.isTransferred ?? recordedCents > 0,
  };
  const save = async (next: SavingsFormValues, reverseTransfer = false) => {
    if (isSaving) return;
    setIsSaving(true);
    setProblem(null);
    try {
      const error = await saveSavingsPlan({ id, periodId, ...next, reverseTransfer });
      setProblem(error);
      if (!error) onClose();
    } catch (error) {
      setProblem(
        `Could not save this savings entry. ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      setIsSaving(false);
    }
  };
  const remove = async () => {
    if (isSaving) return;
    setIsSaving(true);
    setProblem(null);
    try {
      // An unactivated recurring preview needs a zero override to stay cancelled.
      if (!plan) {
        const error = await saveSavingsPlan({
          id,
          periodId,
          ...values,
          amountCents: 0,
          isTransferred: false,
          reverseTransfer: true,
        });
        if (error) {
          setProblem(error);
          return;
        }
      } else await removeSavingsPlan(id);
      onClose();
    } catch (error) {
      setProblem(
        `Could not cancel this savings entry. ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      setIsSaving(false);
    }
  };
  return (
    <BottomSheet
      title="Review savings"
      isOpen
      onOpenChange={(open) => {
        if (!open && !isSaving) onClose();
      }}
    >
      {!goals.some((goal) => goal.id === goalId) && status === 'ready' && (
        <p role="alert">
          This savings goal is unavailable. Restore it in your sheet or cancel this entry; its money
          is still reserved.
        </p>
      )}
      {period?.status === 'closed' && (
        <p>
          This paycheck is closed. Changing its amount does not recalculate a saved rollover; review
          the next paycheck’s “From last paycheck” if needed.
        </p>
      )}
      {confirmation ? (
        <>
          <p>
            {confirmation === 'reverse'
              ? 'Return this entry to planned and remove its recorded contribution from the saved balance? This does not move money at your bank.'
              : 'Cancel this savings entry? Its reservation will be released and any recorded contribution removed from the saved balance. This does not move money at your bank.'}
          </p>
          {problem && <p role="alert">{problem}</p>}
          <Button
            variant="danger"
            isDisabled={isSaving}
            onPress={() =>
              void (confirmation === 'reverse'
                ? save({ ...values, isTransferred: false }, true)
                : remove())
            }
          >
            Confirm
          </Button>
          <Button isDisabled={isSaving} onPress={() => setConfirmation(null)}>
            Keep entry
          </Button>
        </>
      ) : (
        <>
          <SavingsForm
            goals={goals}
            status={status === 'idle' || status === 'loading' ? 'loading' : status}
            onRetry={() => void useSavingsGoalsStore.getState().load()}
            today={today}
            initialValues={values}
            recordedCents={recordedCents}
            isSaving={isSaving}
            errorMessage={problem}
            onSubmit={(next) => void save(next)}
            onCancel={onClose}
            onDelete={() => setConfirmation('remove')}
          />
          {recordedCents > 0 && (
            <Button
              variant="quiet"
              isDisabled={isSaving}
              onPress={() => setConfirmation('reverse')}
            >
              Return to planned
            </Button>
          )}
        </>
      )}
    </BottomSheet>
  );
}
