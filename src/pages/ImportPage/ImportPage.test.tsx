import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import legacyCsv from '../../../tests/fixtures/legacy-period.csv?raw';
import { useCategoriesStore } from '../../data/stores/entityStores';
import { ImportPage } from './ImportPage';

const actions = vi.hoisted(() => ({
  importFromOldSheets: vi.fn(async () => ({
    categories: 1,
    bills: 5,
    planned: 0,
    limits: 3,
    locations: 2,
  })),
}));
vi.mock('../../data/stores/importActions', () => actions);

const meta = {
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
  deleted: false,
};

describe('ImportPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 10));
    vi.clearAllMocks();
    useCategoriesStore.setState({
      byId: { 'c-misc': { ...meta, id: 'c-misc', name: 'Misc', archived: false, flexible: false } },
    });
  });
  afterEach(() => vi.useRealTimers());

  it('reads an uploaded tab, shows the review, and imports', async () => {
    const { container } = render(<ImportPage />);
    const input = container.querySelector('input[type="file"]');
    const file = new File([legacyCsv], 'nov-20.csv', { type: 'text/csv' });
    if (input instanceof HTMLInputElement) await userEvent.upload(input, file);

    expect(await screen.findByText('nov-20.csv')).toBeInTheDocument();
    expect(screen.getByText(/Missing Amount Co/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bills' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^Import \d+ items$/ }));
    expect(actions.importFromOldSheets).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(
        'Added 5 bills, 3 everyday spending amounts, 2 money balances, and 1 category.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'See your bills' })).toBeInTheDocument();
  });

  it('accepts a pasted tab', async () => {
    render(<ImportPage />);
    fireEvent.change(screen.getByLabelText('Or paste a tab'), { target: { value: legacyCsv } });
    await userEvent.click(screen.getByRole('button', { name: 'Add pasted tab' }));
    expect(screen.getByText('Pasted tab 1')).toBeInTheDocument();
    expect(screen.getByLabelText('Or paste a tab')).toHaveValue('');
  });
});
