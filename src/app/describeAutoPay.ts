import type { ToastContent } from '../components/Toast/toastQueue';
import type { BillOccurrence } from '../data/schemas';

/** Builds the "paid by auto-pay" notice, with an Undo that un-marks every bill it lists. */
export function describeAutoPay(
  paid: readonly BillOccurrence[],
  undo: (id: string) => unknown,
): ToastContent | null {
  const first = paid[0];
  if (!first) return null;
  return {
    message:
      paid.length === 1
        ? `${first.name} was paid by auto-pay`
        : `${paid.length} bills were paid by auto-pay`,
    actionLabel: 'Undo',
    onAction: () => paid.forEach((occurrence) => void undo(occurrence.id)),
  };
}
