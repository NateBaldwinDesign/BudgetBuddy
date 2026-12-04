import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { findPeriodForDate } from '../../functions/findPeriodForDate';
import type { PlainDate } from '../../functions/plainDate';
import { usePayPeriodsStore } from './entityStores';

/** All pay periods (oldest first), plus which one is shown: today's unless another was chosen. */
export function usePeriodChoice(today: PlainDate, initialId: string | null = null) {
  const periods = usePayPeriodsStore(
    useShallow((state) =>
      Object.values(state.byId)
        .filter((period) => !period.deleted)
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    ),
  );
  const currentId = useMemo(() => findPeriodForDate(today, periods)?.id, [today, periods]);
  const [chosenId, setChosenId] = useState<string | null>(initialId);
  const periodId = chosenId ?? currentId ?? periods[0]?.id ?? '';
  return { periods, periodId, currentId, setChosenId };
}
