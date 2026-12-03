import {
  FieldError,
  Input,
  Label,
  Text,
  TextArea,
  TextField as AriaTextField,
  type TextFieldProps as AriaTextFieldProps,
} from 'react-aria-components';
import './TextField.css';

export interface TextFieldProps extends Omit<
  AriaTextFieldProps,
  'className' | 'style' | 'children' | 'isInvalid'
> {
  label: string;
  /** Help text under the field. */
  description?: string;
  /** Shown (and read aloud) when set; also marks the field invalid. */
  errorMessage?: string;
  placeholder?: string;
  /** Text shown inside the box before the value, e.g. "$". */
  prefix?: string;
  /** A taller box for several lines of text (e.g. a pasted list). */
  isMultiline?: boolean;
}

/** A labeled single-line input with help text and an error message. Built on React Aria TextField. */
export function TextField({
  label,
  description,
  errorMessage,
  placeholder,
  prefix,
  isMultiline = false,
  ...props
}: TextFieldProps) {
  return (
    <AriaTextField {...props} className="text-field" isInvalid={Boolean(errorMessage)}>
      <Label className="text-field__label">{label}</Label>
      <div className="text-field__box">
        {prefix && (
          <span className="text-field__prefix" aria-hidden="true">
            {prefix}
          </span>
        )}
        {isMultiline ? (
          <TextArea
            className="text-field__input text-field__input--multiline"
            placeholder={placeholder}
            rows={6}
          />
        ) : (
          <Input className="text-field__input" placeholder={placeholder} />
        )}
      </div>
      {description && (
        <Text slot="description" className="text-field__description">
          {description}
        </Text>
      )}
      <FieldError className="text-field__error">{errorMessage}</FieldError>
    </AriaTextField>
  );
}
