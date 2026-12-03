import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';

describe('Badge', () => {
  it('shows its text with the chosen tone', () => {
    render(<Badge tone="danger">Overdue</Badge>);
    expect(screen.getByText('Overdue')).toHaveClass('badge--danger');
  });

  it('is neutral by default', () => {
    render(<Badge>Auto-pay</Badge>);
    expect(screen.getByText('Auto-pay')).toHaveClass('badge--neutral');
  });
});
