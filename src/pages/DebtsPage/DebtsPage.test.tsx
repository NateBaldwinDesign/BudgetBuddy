import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DebtsPage } from './DebtsPage';

describe('DebtsPage', () => {
  it('has its own page for debts', () => {
    render(<DebtsPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Debts' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add debt' })).toBeInTheDocument();
  });
});
