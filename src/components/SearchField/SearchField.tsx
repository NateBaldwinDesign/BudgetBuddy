import { Search, X } from 'lucide-react';
import {
  Button,
  Input,
  Label,
  SearchField as AriaSearchField,
  type SearchFieldProps as AriaSearchFieldProps,
} from 'react-aria-components';
import './SearchField.css';

export interface SearchFieldProps extends Omit<
  AriaSearchFieldProps,
  'className' | 'style' | 'children'
> {
  /** Read aloud; shown on screen only when `isLabelVisible`. */
  label: string;
  isLabelVisible?: boolean;
  placeholder?: string;
}

/** A search box with a clear button; Escape also clears it. Built on React Aria SearchField. */
export function SearchField({
  label,
  isLabelVisible = false,
  placeholder,
  ...props
}: SearchFieldProps) {
  return (
    <AriaSearchField {...props} className="search-field">
      <Label className={isLabelVisible ? 'search-field__label' : 'visually-hidden'}>{label}</Label>
      <div className="search-field__box">
        <Search className="search-field__icon" aria-hidden="true" size={20} />
        <Input className="search-field__input" placeholder={placeholder} />
        <Button className="search-field__clear" aria-label="Clear search">
          <X aria-hidden="true" size={20} />
        </Button>
      </div>
    </AriaSearchField>
  );
}
