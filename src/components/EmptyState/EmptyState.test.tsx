import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from './EmptyState';

describe('EmptyState', () => {
  it('shows the title, message, and action', () => {
    render(
      <EmptyState
        title="No bills yet"
        message="Add your first bill."
        action={<button>Add a bill</button>}
      />,
    );
    expect(screen.getByText('No bills yet')).toBeInTheDocument();
    expect(screen.getByText('Add your first bill.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add a bill' })).toBeInTheDocument();
  });
});
