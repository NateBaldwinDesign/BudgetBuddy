import { useState } from 'react';
import { formatMoney } from '../../functions/formatMoney';
import { Button } from '../Button';
import { TextField } from '../TextField';
import './MoneyField.css';

export interface MoneyFieldProps {
  label: string;
  /** Whole cents, or null when empty. */
  valueCents: number | null;
  onChange: (cents: number | null) => void;
  description?: string;
  errorMessage?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
  /** Allow amounts below zero (refunds, adjustments). Adds a "Make negative" button. */
  allowNegative?: boolean;
  /** Called when the person leaves the field, e.g. to save the amount then. */
  onBlur?: () => void;
}

/** Up to $999,999,999.99. */
const MAX_DIGITS = 11;

const toText = (cents: number | null, isNegative = false) => {
  if (cents === null) return isNegative ? '-' : '';
  const text = formatMoney(Math.abs(cents)).replace('$', '');
  return cents < 0 || isNegative ? `-${text}` : text;
};

/**
 * A dollar amount input that fills in from the cents, like a banking app:
 * typing "452" shows 4.52 and "1" shows 0.01. No decimal point needed.
 */
export function MoneyField({
  valueCents,
  onChange,
  allowNegative = false,
  isDisabled,
  ...props
}: MoneyFieldProps) {
  const [text, setText] = useState(() => toText(valueCents));
  const [lastValue, setLastValue] = useState(valueCents);
  if (valueCents !== lastValue) {
    setLastValue(valueCents);
    setText(toText(valueCents));
  }
  const isNegative = text.startsWith('-');

  const report = (cents: number | null, negative: boolean) => {
    setText(toText(cents, negative));
    setLastValue(cents);
    onChange(cents);
  };

  const handleChange = (next: string) => {
    const digits = next.replace(/\D/g, '').replace(/^0+/, '');
    if (digits.length > MAX_DIGITS) return;
    const negative = allowNegative && next.includes('-');
    const isDeleting = next.length < text.length;
    if (digits === '' && (isDeleting || !/\d/.test(next))) {
      report(null, negative && !isDeleting);
      return;
    }
    const cents = Number(digits);
    report(negative && cents > 0 ? -cents : cents, negative);
  };

  const flipSign = () => {
    if (valueCents === null || valueCents === 0) setText(isNegative ? '' : '-');
    else report(-valueCents, !isNegative);
  };

  const field = (
    <TextField
      {...props}
      isDisabled={isDisabled}
      prefix="$"
      placeholder="0.00"
      inputMode="numeric"
      autoComplete="off"
      value={text}
      onChange={handleChange}
    />
  );

  if (!allowNegative) return field;
  return (
    <div className="money-field">
      {field}
      <Button variant="quiet" isDisabled={isDisabled} onPress={flipSign}>
        {isNegative ? 'Make positive' : 'Make negative'}
      </Button>
    </div>
  );
}
