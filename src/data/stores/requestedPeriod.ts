import { create } from 'zustand';

interface PeriodRequest {
  periodId: string;
  /** Open the Still to do list too (from the closing prompt's Review button). */
  reviewTasks: boolean;
}

const useRequestStore = create<{ request: PeriodRequest | null }>(() => ({ request: null }));

/** Asks the Paycheck page to open a particular pay period, now if it's showing or the next time it opens. */
export const requestPeriod = (periodId: string, { reviewTasks = false } = {}) => {
  useRequestStore.setState({ request: { periodId, reviewTasks } });
};

/** The pay period another page asked to open, if any. */
export const peekRequestedPeriod = () => useRequestStore.getState().request?.periodId ?? null;

/** True when the request also asks to open the Still to do list. */
export const peekRequestedReview = () => useRequestStore.getState().request?.reviewTasks ?? false;

/** Calls back whenever another page asks for a pay period while the Paycheck page is open. */
export const onPeriodRequested = (listener: (request: PeriodRequest) => void) =>
  useRequestStore.subscribe(({ request }) => {
    if (request) listener(request);
  });

export const clearRequestedPeriod = () => {
  useRequestStore.setState({ request: null });
};
