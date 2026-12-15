import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppVersionSection } from './AppVersionSection';

const checkForAppUpdate = vi.fn();
const getFreshCopy = vi.fn();

vi.mock('../../app/appUpdate', () => ({
  checkForAppUpdate: () => checkForAppUpdate(),
  getFreshCopy: () => getFreshCopy(),
}));

describe('AppVersionSection', () => {
  beforeEach(() => {
    checkForAppUpdate.mockReset();
    getFreshCopy.mockReset();
  });

  it('shows which version of the app is running', () => {
    render(<AppVersionSection />);
    expect(screen.getByText('Dec 15, 2026 · test')).toBeInTheDocument();
  });

  it('says so when the app is already on the latest version', async () => {
    checkForAppUpdate.mockResolvedValue('latest');
    render(<AppVersionSection />);
    await userEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
    expect(await screen.findByRole('status')).toHaveTextContent('You have the latest version.');
  });

  it('says a new version is installing when one is found', async () => {
    checkForAppUpdate.mockResolvedValue('installing');
    render(<AppVersionSection />);
    await userEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Installing the new version. The app will reload in a moment.',
    );
  });

  it('points to a fresh copy when the check can’t finish', async () => {
    checkForAppUpdate.mockRejectedValue(new Error('offline'));
    render(<AppVersionSection />);
    await userEvent.click(screen.getByRole('button', { name: 'Check for updates' }));
    expect(await screen.findByRole('status')).toHaveTextContent(
      'Couldn’t check for updates. Try “Get a fresh copy” below.',
    );
  });

  it('gets a fresh copy of the app when asked', async () => {
    render(<AppVersionSection />);
    await userEvent.click(screen.getByRole('button', { name: 'Get a fresh copy' }));
    expect(getFreshCopy).toHaveBeenCalledTimes(1);
  });
});
