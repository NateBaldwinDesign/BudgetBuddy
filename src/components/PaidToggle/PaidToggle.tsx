import { Check } from 'lucide-react';
import { Checkbox } from 'react-aria-components';
import './PaidToggle.css';

export interface PaidToggleProps {
  /** The bill's name, used in the spoken label "Mark Internet paid". */
  name: string;
  isPaid: boolean;
  onChange: (isPaid: boolean) => void;
  isDisabled?: boolean;
}

/** A round 44px check button that marks one bill paid or unpaid. Built on React Aria Checkbox. */
export function PaidToggle({ name, isPaid, onChange, isDisabled }: PaidToggleProps) {
  return (
    <Checkbox
      className="paid-toggle"
      aria-label={`Mark ${name} paid`}
      isSelected={isPaid}
      onChange={onChange}
      isDisabled={isDisabled}
    >
      <span className="paid-toggle__circle" aria-hidden="true">
        <Check size={20} strokeWidth={3} />
      </span>
    </Checkbox>
  );
}
