import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProgressMeter } from './ProgressMeter';

describe('ProgressMeter', () => {
  it('reads out its label and value', () => {
    render(
      <ProgressMeter
        label="Groceries"
        value={7500}
        maxValue={40000}
        valueLabel="$75.00 of $400.00"
        status="ok"
      />,
    );
    const meter = screen.getByRole('meter', { name: 'Groceries' });
    expect(meter).toHaveAttribute('aria-valuetext', '$75.00 of $400.00');
  });

  it('stops the bar at full when over the limit', () => {
    render(
      <ProgressMeter
        label="Gas"
        value={500}
        maxValue={400}
        valueLabel="$5.00 of $4.00"
        status="danger"
      />,
    );
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '400');
  });
});
