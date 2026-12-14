import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useConnectionStore } from '../data/stores/connectionStore';
import { App } from './App';

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [false, vi.fn()],
    offlineReady: [false, vi.fn()],
    updateServiceWorker: vi.fn(),
  }),
}));

describe('App', () => {
  beforeEach(() => {
    window.location.hash = '';
    useConnectionStore.setState({ spreadsheetId: 'sheet-1' });
  });

  it('shows setup until a budget sheet is connected', async () => {
    useConnectionStore.setState({ spreadsheetId: '' });
    render(<App />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Welcome to Budget Buddy' }),
    ).toBeInTheDocument();
  });

  it('opens on the Paycheck page', async () => {
    render(<App />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'This paycheck' }),
    ).toBeInTheDocument();
  });

  it.each([
    ['#/paycheck', 'This paycheck'],
    ['#/paycheck/spending', 'This paycheck'],
    ['#/spending', 'This paycheck'],
    ['#/bills', 'Bills'],
    ['#/debts', 'Debts'],
    ['#/income', 'Income'],
    ['#/more/income', 'Income'],
    ['#/savings', 'Savings goals'],
    ['#/more/savings', 'Savings goals'],
    ['#/plan', 'Bills'],
    ['#/more', 'More'],
    ['#/allowances', 'Allowances'],
    ['#/more/categories', 'Categories'],
    ['#/more/pay-calendar', 'Pay calendar'],
  ])('shows the right page for %s', async (hash, heading) => {
    window.location.hash = hash;
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
  });

  it('shows a friendly page for unknown addresses', async () => {
    window.location.hash = '#/nowhere';
    render(<App />);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Page not found' }),
    ).toBeInTheDocument();
  });
});
