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
    ['1', 1, '0.01'],
    ['452', 452, '4.52'],
    ['100000', 100000, '1,000.00'],
    ['$12.50', 1250, '12.50'],
  ])('fills in from the cents: "%s" is %i cents, shown as "%s"', async (typed, cents, shown) => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const input = screen.getByRole('textbox', { name: 'Amount' });
    await userEvent.type(input, typed);
    expect(onChange).toHaveBeenLastCalledWith(cents);
    expect(input).toHaveValue(shown);
  });

  it('opens the number pad on phones', () => {
    render(<Harness onChange={vi.fn()} />);
    expect(screen.getByRole('textbox', { name: 'Amount' })).toHaveAttribute('inputmode', 'numeric');
  });

  it('backs out one digit at a time, then empties', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const input = screen.getByRole('textbox', { name: 'Amount' });
    await userEvent.type(input, '452{Backspace}');
    expect(input).toHaveValue('0.45');
    await userEvent.type(input, '{Backspace}{Backspace}');
    expect(input).toHaveValue('');
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('ignores a minus sign unless negatives are allowed', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    await userEvent.type(screen.getByRole('textbox', { name: 'Amount' }), '-5');
    expect(onChange).toHaveBeenLastCalledWith(5);
    expect(screen.queryByRole('button', { name: 'Make negative' })).not.toBeInTheDocument();
  });

  it('can be made negative with a button or a minus sign', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} allowNegative />);
    const input = screen.getByRole('textbox', { name: 'Amount' });
    await userEvent.type(input, '2000');
    await userEvent.click(screen.getByRole('button', { name: 'Make negative' }));
    expect(onChange).toHaveBeenLastCalledWith(-2000);
    expect(input).toHaveValue('-20.00');
    await userEvent.click(screen.getByRole('button', { name: 'Make positive' }));
    expect(onChange).toHaveBeenLastCalledWith(2000);
    await userEvent.clear(input);
    await userEvent.type(input, '-5');
    expect(onChange).toHaveBeenLastCalledWith(-5);
  });

  it('reports empty as null', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const input = screen.getByRole('textbox', { name: 'Amount' });
    await userEvent.type(input, '5');
    await userEvent.clear(input);
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it('tells the parent when the person leaves the field', async () => {
    const onBlur = vi.fn();
    render(<MoneyField label="Amount" valueCents={500} onChange={vi.fn()} onBlur={onBlur} />);
    await userEvent.click(screen.getByLabelText('Amount'));
    await userEvent.tab();
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});
