import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LimitCard } from './LimitCard';

const summary = {
  categoryId: 'food',
  categoryName: 'Groceries',
  limitCents: 40000,
  usedCents: 7500,
};
const renderCard = (props: Partial<Parameters<typeof LimitCard>[0]> = {}) =>
  render(
    <ul>
      <LimitCard summary={summary} status="ok" {...props} />
    </ul>,
  );

describe('LimitCard', () => {
  it('shows spending against the limit and what is left', () => {
    renderCard();
    expect(screen.getByText('$75.00 of $400.00')).toBeInTheDocument();
    expect(screen.getByText('$325.00 left')).toBeInTheDocument();
    expect(screen.getByRole('meter', { name: 'Groceries' })).toBeInTheDocument();
  });

  it.each([
    ['info', 'Heads up · $325.00 left'],
    ['caution', 'Getting close · $325.00 left'],
    ['danger', 'At limit · $325.00 left'],
  ] as const)('words the %s status', (status, text) => {
    renderCard({ status });
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('says how much it is over', () => {
    renderCard({ summary: { ...summary, usedCents: 41250 }, status: 'danger' });
    expect(screen.getByText('Over by $12.50')).toBeInTheDocument();
  });

  it('shows spending without a meter when there is no limit', () => {
    renderCard({ summary: { ...summary, limitCents: null } });
    expect(screen.getByText('$75.00 spent')).toBeInTheDocument();
    expect(screen.getByText('No limit set')).toBeInTheDocument();
    expect(screen.queryByRole('meter')).not.toBeInTheDocument();
  });
});
