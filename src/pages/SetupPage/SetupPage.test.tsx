import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SetupPage } from './SetupPage';

const isSignedIn = vi.fn(() => false);
vi.mock('../../data/sync/connection', () => ({
  googleAuth: { isSignedIn: () => isSignedIn() },
  signIn: vi.fn(),
  startNewBudget: vi.fn(),
  openSharedBudget: vi.fn(),
}));

beforeEach(() => isSignedIn.mockReset());

describe('SetupPage', () => {
  it('starts with sign-in for someone new', () => {
    isSignedIn.mockReturnValue(false);
    render(<SetupPage />);
    expect(screen.getByRole('button', { name: 'Sign in with Google' })).toBeInTheDocument();
  });

  it('skips sign-in after a reload when we already know who you are', () => {
    isSignedIn.mockReturnValue(true);
    render(<SetupPage />);
    expect(screen.getByRole('heading', { name: 'Set up your budget' })).toBeInTheDocument();
  });
});
