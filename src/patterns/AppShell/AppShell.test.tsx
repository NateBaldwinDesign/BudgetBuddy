import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { AppShell } from './AppShell';

describe('AppShell', () => {
  it('shows the header, main content, navigation, and sync status', () => {
    const { hook } = memoryLocation({ path: '/' });
    render(
      <Router hook={hook}>
        <AppShell syncStatus="saved" isOnline>
          <p>Page content</p>
        </AppShell>
      </Router>,
    );
    expect(screen.getByRole('banner')).toHaveTextContent('Budget Buddy');
    expect(screen.getByRole('main')).toHaveTextContent('Page content');
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
  });

  it('shows the offline banner when offline', () => {
    const { hook } = memoryLocation({ path: '/' });
    render(
      <Router hook={hook}>
        <AppShell syncStatus="offline" isOnline={false}>
          <p>Page content</p>
        </AppShell>
      </Router>,
    );
    expect(screen.getByText(/you’re offline/i)).toBeInTheDocument();
  });
});
