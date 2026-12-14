import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usePreferencesStore } from '../../data/stores/preferencesStore';
import { INITIAL_SYNC_STATE, useSyncStatusStore } from '../../data/sync/syncStatusStore';
import { MorePage } from './MorePage';

describe('MorePage', () => {
  beforeEach(() => usePreferencesStore.setState({ theme: 'system', contrast: 'system' }));

  it('links to past paychecks', () => {
    render(<MorePage />);
    expect(screen.getByRole('button', { name: /Past paychecks/ })).toBeInTheDocument();
  });

  it('links to income, now that Savings has its own tab', () => {
    render(<MorePage />);
    expect(screen.getByRole('button', { name: /Income/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Savings goals/ })).not.toBeInTheDocument();
  });

  it('links to balancing bills', () => {
    render(<MorePage />);
    expect(screen.getByRole('button', { name: /Balance my bills/ })).toBeInTheDocument();
  });

  it('saves the chosen theme and contrast', async () => {
    const user = userEvent.setup();
    render(<MorePage />);
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    await user.click(screen.getByRole('radio', { name: 'High' }));
    expect(usePreferencesStore.getState()).toMatchObject({ theme: 'dark', contrast: 'more' });
  });

  it('shows "Needs your choice" questions and clears them once answered', async () => {
    useSyncStatusStore.setState({
      ...INITIAL_SYNC_STATE,
      conflictCount: 1,
      conflicts: [
        {
          id: 'categories_c1_name',
          entity: 'categories',
          entityId: 'c1',
          itemName: 'Gas',
          field: 'name',
          ourValue: 'Fuel',
          theirValue: 'Gasoline',
          theirUpdatedBy: 'sarah@example.com',
          detectedAt: '2026-12-04T10:00:00.000Z',
        },
      ],
    });
    const user = userEvent.setup();
    render(<MorePage />);
    await user.click(screen.getByRole('button', { name: 'Keep theirs' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'More' })).toBeInTheDocument();
    await vi.waitFor(() => expect(screen.queryByText('Needs your choice')).not.toBeInTheDocument());
  });
});
