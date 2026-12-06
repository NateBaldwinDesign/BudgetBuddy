import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import legacyCsv from '../../../tests/fixtures/legacy-period.csv?raw';
import { usePayPeriodsStore } from '../../data/stores/entityStores';
import { PastPaychecksImportPage } from './PastPaychecksImportPage';

const importPastPaychecks = vi.hoisted(() =>
  vi.fn(async () => ({ paychecks: 1, bills: 10, planned: 2 })),
);
vi.mock('../../data/stores/pastPaycheckActions', async (importOriginal) => ({
  ...(await importOriginal<object>()),
  importPastPaychecks,
}));

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};

const upload = async (container: HTMLElement, name: string, text: string) => {
  const input = container.querySelector('input[type="file"]');
  if (input instanceof HTMLInputElement)
    await userEvent.upload(input, new File([text], name, { type: 'text/csv' }));
};

describe('PastPaychecksImportPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 10));
    vi.clearAllMocks();
    usePayPeriodsStore.setState({
      byId: {
        'pay-2026-12-04': {
          ...meta,
          id: 'pay-2026-12-04',
          startDate: '2026-12-04',
          endDate: '2026-12-17',
          leftoverChoice: null,
          leftoverAmountCents: null,
          carryoverCents: null,
          balanceCorrectionCents: null,
          status: 'open',
        },
      },
    });
  });
  afterEach(() => vi.useRealTimers());

  it('matches a tab to the paycheck from its title and brings it in', async () => {
    const { container } = render(<PastPaychecksImportPage />);
    await upload(container, 'nov-20.csv', legacyCsv);

    expect(await screen.findByText('nov-20.csv')).toBeInTheDocument();
    expect(
      screen.getByText('10 bills · 2 planned · 3 everyday spending · 3 balances'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Missing Amount Co/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nov 20 – Dec 3/ })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Bring in 1 past paycheck' }));
    expect(importPastPaychecks).toHaveBeenCalledWith(
      [expect.objectContaining({ period: expect.objectContaining({ id: 'pay-2026-11-20' }) })],
      '2026-12-10',
    );
    expect(
      await screen.findByText('Brought in 1 past paycheck with 10 bills and 2 planned items.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See past paychecks' })).toBeInTheDocument();
  });

  it('won’t bring in two tabs for the same paycheck', async () => {
    const { container } = render(<PastPaychecksImportPage />);
    await upload(container, 'a.csv', legacyCsv);
    await upload(container, 'b.csv', legacyCsv);

    expect(await screen.findByText(/Two tabs are set to the same paycheck/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Bring in 2 past paychecks' })).toBeDisabled();
  });
});
