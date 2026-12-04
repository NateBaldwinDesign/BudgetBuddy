let requested: string | null = null;

/** Asks the Paycheck page to open a particular pay period the next time it opens. */
export const requestPeriod = (periodId: string) => {
  requested = periodId;
};

/** The pay period another page asked to open, if any. */
export const peekRequestedPeriod = () => requested;

export const clearRequestedPeriod = () => {
  requested = null;
};
