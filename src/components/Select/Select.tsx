import { ChevronDown } from 'lucide-react';
import {
  Button,
  FieldError,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Select as AriaSelect,
  SelectValue,
  Text,
} from 'react-aria-components';
import './Select.css';

export interface SelectOption<Value extends string> {
  value: Value;
  label: string;
}

export interface SelectProps<Value extends string> {
  label: string;
  options: readonly SelectOption<Value>[];
  value: Value | null;
  onChange: (value: Value) => void;
  placeholder?: string;
  description?: string;
  errorMessage?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
}

/** Pick one item from a list that opens in a popover. Built on React Aria Select. */
export function Select<Value extends string>({
  label,
  options,
  value,
  onChange,
  placeholder = 'Choose…',
  description,
  errorMessage,
  ...props
}: SelectProps<Value>) {
  return (
    <AriaSelect
      {...props}
      className="select"
      value={value}
      placeholder={placeholder}
      isInvalid={Boolean(errorMessage)}
      onChange={(next) => {
        const match = options.find((option) => option.value === next);
        if (match) onChange(match.value);
      }}
    >
      <Label className="select__label">{label}</Label>
      <Button className="select__button">
        <SelectValue className="select__value" />
        <ChevronDown aria-hidden="true" size={20} />
      </Button>
      {description && (
        <Text slot="description" className="select__description">
          {description}
        </Text>
      )}
      <FieldError className="select__error">{errorMessage}</FieldError>
      <Popover className="select__popover">
        <ListBox className="select__list">
          {options.map((option) => (
            <ListBoxItem key={option.value} id={option.value} className="select__option">
              {option.label}
            </ListBoxItem>
          ))}
        </ListBox>
      </Popover>
    </AriaSelect>
  );
}
