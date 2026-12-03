import type { ReactNode } from 'react';
import { Button as AriaButton, type ButtonProps as AriaButtonProps } from 'react-aria-components';
import './Button.css';

/** floating: a primary button pinned above the bottom navigation, for the page's main action. */
export type ButtonVariant = 'primary' | 'secondary' | 'quiet' | 'danger' | 'floating';

export interface ButtonProps extends Omit<AriaButtonProps, 'className' | 'children' | 'style'> {
  variant?: ButtonVariant;
  isFullWidth?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'secondary',
  isFullWidth = false,
  children,
  ...props
}: ButtonProps) {
  const classNames = ['button', `button--${variant}`, isFullWidth && 'button--full-width']
    .filter(Boolean)
    .join(' ');
  return (
    <AriaButton {...props} className={classNames}>
      {children}
    </AriaButton>
  );
}
