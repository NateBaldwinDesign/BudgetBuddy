import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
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
  });

  it('opens on the Home page', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { level: 1, name: 'Home' })).toBeInTheDocument();
  });

  it.each([
    ['#/paycheck', 'This paycheck'],
    ['#/spending', 'Spending'],
    ['#/plan', 'Plan'],
    ['#/more', 'More'],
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
