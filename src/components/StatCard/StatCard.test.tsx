import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StatCard } from './StatCard';

describe('StatCard', () => {
  it('shows a label, value, and detail', () => {
    render(<StatCard label="Where our money is" value="$2,800.25" detail="3 places" />);
    expect(screen.getByText('Where our money is')).toBeInTheDocument();
    expect(screen.getByText('$2,800.25')).toBeInTheDocument();
    expect(screen.getByText('3 places')).toBeInTheDocument();
  });
});
