import type { LucideIcon } from 'lucide-react';
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components';
import './IconButton.css';

export interface IconButtonProps extends Omit<AriaButtonProps, 'className' | 'children' | 'style'> {
  /** Accessible name, also shown as a tooltip-free label for screen readers. */
  label: string;
  icon: LucideIcon;
  variant?: 'quiet' | 'secondary';
}

export function IconButton({ label, icon: Icon, variant = 'quiet', ...props }: IconButtonProps) {
  return (
    <AriaButton {...props} aria-label={label} className={`icon-button icon-button--${variant}`}>
      <Icon aria-hidden="true" size={20} strokeWidth={2} />
    </AriaButton>
  );
}
