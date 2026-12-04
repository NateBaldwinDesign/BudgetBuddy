import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Tabs } from './Tabs';

const items = [
  { id: 'bills', label: 'Bills', content: <p>Bills here</p> },
  { id: 'spending', label: 'Spending', content: <p>Spending here</p> },
];

describe('Tabs', () => {
  it('shows only the chosen tab’s content', () => {
    render(<Tabs label="Paycheck views" items={items} selectedId="bills" onChange={vi.fn()} />);
    expect(screen.getByRole('tablist', { name: 'Paycheck views' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Bills' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('Bills here')).toBeInTheDocument();
    expect(screen.queryByText('Spending here')).not.toBeInTheDocument();
  });

  it('asks to switch when another tab is chosen', async () => {
    const onChange = vi.fn();
    render(<Tabs label="Paycheck views" items={items} selectedId="bills" onChange={onChange} />);
    await userEvent.click(screen.getByRole('tab', { name: 'Spending' }));
    expect(onChange).toHaveBeenCalledWith('spending');
  });
});
