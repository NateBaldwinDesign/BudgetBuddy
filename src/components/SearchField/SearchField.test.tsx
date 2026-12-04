import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import { SearchField } from './SearchField';

function Demo() {
  const [value, setValue] = useState('');
  return <SearchField label="Search bills" value={value} onChange={setValue} />;
}

describe('SearchField', () => {
  it('is a labeled search box', () => {
    render(<Demo />);
    expect(screen.getByRole('searchbox', { name: 'Search bills' })).toBeInTheDocument();
  });

  it('clears with the clear button', async () => {
    render(<Demo />);
    const box = screen.getByRole('searchbox', { name: 'Search bills' });
    await userEvent.type(box, 'rent');
    await userEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(box).toHaveValue('');
  });

  it('clears with Escape', async () => {
    render(<Demo />);
    const box = screen.getByRole('searchbox', { name: 'Search bills' });
    await userEvent.type(box, 'rent{Escape}');
    expect(box).toHaveValue('');
  });
});
