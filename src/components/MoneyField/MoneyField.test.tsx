import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { MoneyField } from './MoneyField';

function Harness({
  onChange,
  allowNegative,
}: {
  onChange: (cents: number | null) => void;
  allowNegative?: boolean;
}) {
  const [value, setValue] = useState<number | null>(null);
  return (
    <MoneyField
      label="Amount"
      valueCents={value}
      allowNegative={allowNegative}
      onChange={(cents) => {
        setValue(cents);
        onChange(cents);
      }}
    />
  );
}

describe('MoneyField', () => {
  it.each([
    ['$1,000', 100000, '1,000.00'],
    ['1000.5', 100050, '1,000.50'],
    ['12', 1200, '12.00'],
  ])('reads "%s" as %i cents and tidies it to "%s"', async (typed, cents, tidy) => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const input = screen.getByRole('textbox', { name: 'Amount' });
    await userEvent.type(input, typed);
    expect(onChange).toHaveBeenLastCalledWith(cents);
    await userEvent.tab();
    expect(input).toHaveValue(tidy);
  });

  it('explains when the text is not an amount', async () => {
    render(<Harness onChange={vi.fn()} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Amount' }), '12.3.4');
    await userEvent.tab();
    expect(screen.getByText('Enter an amount like 12.50')).toBeInTheDocument();
  });

  it('refuses negative amounts unless allowed', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Amount' }), '-5');
    await userEvent.tab();
    expect(onChange).not.toHaveBeenCalledWith(-500);
    expect(screen.getByText('Enter an amount of zero or more')).toBeInTheDocument();
  });

  it('reports empty as null', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const input = screen.getByRole('textbox', { name: 'Amount' });
    await userEvent.type(input, '5');
    await userEvent.clear(input);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});
