import { Label, Radio, RadioGroup } from 'react-aria-components';
import './ChoiceGroup.css';

export interface ChoiceOption<Value extends string> {
  value: Value;
  label: string;
}

export interface ChoiceGroupProps<Value extends string> {
  label: string;
  options: readonly ChoiceOption<Value>[];
  value: Value;
  onChange: (value: Value) => void;
}

/** A row of mutually exclusive choices (segmented look), built on React Aria RadioGroup. */
export function ChoiceGroup<Value extends string>({
  label,
  options,
  value,
  onChange,
}: ChoiceGroupProps<Value>) {
  return (
    <RadioGroup
      className="choice-group"
      value={value}
      orientation="horizontal"
      onChange={(next) => {
        const match = options.find((option) => option.value === next);
        if (match) onChange(match.value);
      }}
    >
      <Label className="choice-group__label">{label}</Label>
      <div className="choice-group__options">
        {options.map((option) => (
          <Radio key={option.value} value={option.value} className="choice-group__option">
            {option.label}
          </Radio>
        ))}
      </div>
    </RadioGroup>
  );
}
