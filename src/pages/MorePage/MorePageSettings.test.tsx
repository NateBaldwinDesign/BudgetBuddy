import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSettingsStore } from '../../data/stores/entityStores';
import { INITIAL_SYNC_STATE, useSyncStatusStore } from '../../data/sync/syncStatusStore';
import { BudgetSettingsSection } from './BudgetSettingsSection';
import { SharingSection } from './SharingSection';
import { SignOutSection } from './SignOutSection';

const connection = vi.hoisted(() => ({
  shareBudget: vi.fn(() => Promise.resolve()),
  signOutAndForget: vi.fn(() => Promise.resolve()),
  spreadsheetUrl: (id: string) => `https://sheet/${id}`,
}));
vi.mock('../../data/sync/connection', () => connection);

describe('BudgetSettingsSection', () => {
  const save = vi.fn();
  beforeEach(() => {
    save.mockReset();
    useSettingsStore.setState({ byId: {}, save });
  });

  it('saves warning levels only when they make sense', async () => {
    const user = userEvent.setup();
    render(<BudgetSettingsSection />);
    const warning = screen.getByRole('textbox', { name: 'Warning at (%)' });
    await user.clear(warning);
    await user.type(warning, '7');
    expect(screen.getByRole('alert')).toHaveTextContent('Each level should be higher');
    expect(save).not.toHaveBeenCalled();
    await user.type(warning, '9');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(save).toHaveBeenCalledWith({ id: 'warningCautionPercent', value: '79' });
  });

  it('saves the balancing window', async () => {
    const user = userEvent.setup();
    render(<BudgetSettingsSection />);
    await user.click(screen.getByRole('button', { name: /Bill balancing/ }));
    await user.click(screen.getByRole('option', { name: 'Up to 1 paycheck early' }));
    expect(save).toHaveBeenCalledWith({ id: 'balancingWindow', value: '1' });
  });
});

describe('SharingSection', () => {
  it('checks the email, then shares', async () => {
    const user = userEvent.setup();
    render(<SharingSection />);
    const email = screen.getByRole('textbox', { name: /email/ });
    await user.type(email, 'sarah');
    await user.click(screen.getByRole('button', { name: 'Share our budget' }));
    expect(screen.getByText('Enter an email like name@gmail.com')).toBeInTheDocument();
    await user.type(email, '@example.com');
    await user.click(screen.getByRole('button', { name: 'Share our budget' }));
    expect(connection.shareBudget).toHaveBeenCalledWith('sarah@example.com');
    expect(await screen.findByRole('status')).toHaveTextContent('Shared with sarah@example.com');
  });
});

describe('SignOutSection', () => {
  it('warns about unsaved changes before signing out', async () => {
    useSyncStatusStore.setState({ ...INITIAL_SYNC_STATE, waitingCount: 2 });
    const user = userEvent.setup();
    render(<SignOutSection />);
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    expect(await screen.findByText(/2 changes haven’t been saved/)).toBeInTheDocument();
    const buttons = screen.getAllByRole('button', { name: 'Sign out' });
    await user.click(buttons[buttons.length - 1] as HTMLElement);
    expect(connection.signOutAndForget).toHaveBeenCalled();
  });
});
