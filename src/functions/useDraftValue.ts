import { useState } from 'react';

/**
 * A local copy of a saved value for fields that save when you leave them. The copy follows the
 * saved value whenever that changes (e.g. after a rescale or Undo).
 */
export function useDraftValue<Value>(value: Value): [Value, (next: Value) => void] {
  const [draft, setDraft] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  if (!Object.is(value, lastValue)) {
    setLastValue(value);
    setDraft(value);
  }
  return [draft, setDraft];
}
