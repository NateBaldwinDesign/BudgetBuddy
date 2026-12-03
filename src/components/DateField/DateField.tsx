import { TextField } from '../TextField';

export interface DateFieldProps {
  label: string;
  /** "YYYY-MM-DD", or '' when empty. */
  value: string;
  onChange: (date: string) => void;
  description?: string;
  errorMessage?: string;
  isRequired?: boolean;
  isDisabled?: boolean;
}

/**
 * A date input that opens the phone's own date picker and still accepts typing on a computer.
 * Wraps TextField; the value is always "YYYY-MM-DD".
 */
export function DateField(props: DateFieldProps) {
  return <TextField {...props} type="date" />;
}
