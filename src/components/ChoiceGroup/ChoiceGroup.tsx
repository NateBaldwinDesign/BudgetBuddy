import { Label, Radio, RadioGroup, Text } from 'react-aria-components';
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
  /** Help text under the choices, e.g. why they're turned off. */
  description?: string;
  isDisabled?: boolean;
}

/** A row of mutually exclusive choices (segmented look), built on React Aria RadioGroup. */
export function ChoiceGroup<Value extends string>({
  label,
  options,
  value,
  onChange,
  description,
  isDisabled,
}: ChoiceGroupProps<Value>) {
  return (
    <RadioGroup
      className="choice-group"
      value={value}
      orientation="horizontal"
      isDisabled={isDisabled}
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
      {description && (
        <Text slot="description" className="choice-group__description">
          {description}
        </Text>
      )}
    </RadioGroup>
  );
}
