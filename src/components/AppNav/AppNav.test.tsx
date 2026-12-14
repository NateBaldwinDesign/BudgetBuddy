import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';
import { AppNav } from './AppNav';

describe('AppNav', () => {
  it('lists the six main areas and marks the current one', () => {
    const { hook } = memoryLocation({ path: '/allowances' });
    render(
      <Router hook={hook}>
        <AppNav />
      </Router>,
    );
    const nav = screen.getByRole('navigation', { name: 'Main' });
    const links = ['Paycheck', 'Bills', 'Debts', 'Savings', 'Allowances', 'More'].map((name) =>
      screen.getByRole('link', { name }),
    );
    expect(nav).toContainElement(links[0] ?? null);
    expect(screen.getByRole('link', { name: 'Allowances' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    expect(screen.getByRole('link', { name: 'Paycheck' })).not.toHaveAttribute('aria-current');
    expect(screen.queryByRole('link', { name: 'Home' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Income' })).not.toBeInTheDocument();
  });
});
