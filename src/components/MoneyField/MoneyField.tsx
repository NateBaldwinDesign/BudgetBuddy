import { useState } from 'react';
import { formatMoney } from '../../functions/formatMoney';
import { parseMoneyInput } from '../../functions/parseMoneyInput';
import { TextField } from '../TextField';

export interface MoneyFieldProps {
  label: string;
  /** Whole cents, or null when empty. */
  valueCents: number | null;
  onChange: (cents: number | null) => void;
  description?: string;
  errorMessage?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  /** Allow amounts below zero (refunds, adjustments). */
  allowNegative?: boolean;
}

const toText = (cents: number | null) =>
  cents === null ? '' : formatMoney(cents).replace('$', '');

/** A dollar amount input. Accepts "$1,000", "1000.5", etc. and tidies the text when you leave the field. */
export function MoneyField({
  valueCents,
  onChange,
  errorMessage,
  allowNegative = false,
  ...props
}: MoneyFieldProps) {
  const [text, setText] = useState(() => toText(valueCents));
  const [typingError, setTypingError] = useState<string | null>(null);
  const [lastValue, setLastValue] = useState(valueCents);
  if (valueCents !== lastValue) {
    setLastValue(valueCents);
    setText(toText(valueCents));
  }

  const handleChange = (next: string) => {
    setText(next);
    setTypingError(null);
    const cents = next.trim() === '' ? null : parseMoneyInput(next);
    if (cents === null && next.trim() !== '') return;
    if (cents !== null && cents < 0 && !allowNegative) return;
    setLastValue(cents);
    onChange(cents);
  };

  const handleBlur = () => {
    if (text.trim() === '') return;
    const cents = parseMoneyInput(text);
    if (cents === null) setTypingError('Enter an amount like 12.50');
    else if (cents < 0 && !allowNegative) setTypingError('Enter an amount of zero or more');
    else setText(toText(cents));
  };

  return (
    <TextField
      {...props}
      prefix="$"
      inputMode="decimal"
      autoComplete="off"
      value={text}
      onChange={handleChange}
      onBlur={handleBlur}
      errorMessage={typingError ?? errorMessage}
    />
  );
}
