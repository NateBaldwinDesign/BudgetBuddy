import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ComboField } from './ComboField';

function Harness({ onChange }: { onChange: (value: string) => void }) {
  const [value, setValue] = useState('');
  return (
    <ComboField
      label="Where"
      value={value}
      onChange={(next) => {
        setValue(next);
        onChange(next);
      }}
      options={['Costco', 'Mav Mart', 'Maverik']}
      suggestions={value.length >= 2 ? ['Maverik', 'Mav Mart'] : []}
      description="Like Costco"
    />
  );
}

describe('ComboField', () => {
  it('shows suggestions as you type and fills in the one you pick', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const field = screen.getByRole('combobox', { name: 'Where' });
    expect(field).toHaveAccessibleDescription('Like Costco');
    await userEvent.type(field, 'M');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    await userEvent.type(field, 'a');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Maverik',
      'Mav Mart',
    ]);
    await userEvent.click(screen.getByRole('option', { name: 'Mav Mart' }));
    expect(field).toHaveValue('Mav Mart');
    expect(onChange).toHaveBeenLastCalledWith('Mav Mart');
  });

  it('keeps whatever you type, even if it isn’t suggested', async () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const field = screen.getByRole('combobox', { name: 'Where' });
    await userEvent.type(field, 'Sinclair');
    await userEvent.tab();
    expect(field).toHaveValue('Sinclair');
    expect(onChange).toHaveBeenLastCalledWith('Sinclair');
  });
});
