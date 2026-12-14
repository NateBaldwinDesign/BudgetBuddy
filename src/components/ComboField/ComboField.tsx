import {
  ComboBox,
  FieldError,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Popover,
  Text,
} from 'react-aria-components';
import './ComboField.css';

export interface ComboFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Every choice there is. */
  options: readonly string[];
  /** The options to show for what's typed, in order; the menu shows only while there are some. */
  suggestions: readonly string[];
  description?: string;
  errorMessage?: string;
  placeholder?: string;
}

/**
 * A text field that suggests earlier answers as you type, but takes anything.
 * Built on React Aria ComboBox; the caller decides which options match.
 */
export function ComboField({
  label,
  value,
  onChange,
  options,
  suggestions,
  description,
  errorMessage,
  placeholder,
}: ComboFieldProps) {
  // React Aria only opens the menu for matches already in its list, so it gets every option
  // (suggestions first) and hides the rest with its filter.
  const shown = new Set(suggestions);
  const items = [...suggestions, ...options.filter((name) => !shown.has(name))].map((name) => ({
    id: name,
    name,
  }));
  return (
    <ComboBox
      className="combo-field"
      inputValue={value}
      onInputChange={onChange}
      defaultFilter={(text) => shown.has(text)}
      allowsCustomValue
      menuTrigger="input"
      isInvalid={Boolean(errorMessage)}
    >
      <Label className="combo-field__label">{label}</Label>
      <div className="combo-field__box">
        <Input className="combo-field__input" placeholder={placeholder} />
      </div>
      {description && (
        <Text slot="description" className="combo-field__description">
          {description}
        </Text>
      )}
      <FieldError className="combo-field__error">{errorMessage}</FieldError>
      <Popover className="combo-field__popover">
        <ListBox className="combo-field__list" items={items}>
          {(item: { id: string; name: string }) => (
            <ListBoxItem className="combo-field__option" textValue={item.name}>
              {item.name}
            </ListBoxItem>
          )}
        </ListBox>
      </Popover>
    </ComboBox>
  );
}
