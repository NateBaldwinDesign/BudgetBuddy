import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { BillsPage } from './BillsPage';

const navigate = vi.hoisted(() => vi.fn());
vi.mock('wouter', async (importOriginal) => ({
  ...(await importOriginal<typeof import('wouter')>()),
  useLocation: () => ['/bills', navigate],
}));

describe('BillsPage', () => {
  it('shows bills, but not debts or income (they have their own pages)', () => {
    render(<BillsPage />);
    expect(screen.getByRole('heading', { level: 1, name: 'Bills' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Debts' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Income' })).not.toBeInTheDocument();
  });

  it('opens the bill balancing suggestion', async () => {
    render(<BillsPage />);
    await userEvent.click(screen.getByRole('button', { name: 'Balance my bills' }));
    expect(navigate).toHaveBeenCalledWith('/bills/balance');
  });
});
