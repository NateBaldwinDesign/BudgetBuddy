import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ChoiceGroup } from './ChoiceGroup';

const OPTIONS = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

describe('ChoiceGroup', () => {
  it('shows the selected choice and reports changes', async () => {
    const onChange = vi.fn();
    render(<ChoiceGroup label="Theme" options={OPTIONS} value="light" onChange={onChange} />);
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Light' })).toBeChecked();
    await userEvent.click(screen.getByRole('radio', { name: 'Dark' }));
    expect(onChange).toHaveBeenCalledWith('dark');
  });

  it('can be turned off, with a note saying why', () => {
    render(
      <ChoiceGroup
        label="Theme"
        options={OPTIONS}
        value="light"
        onChange={vi.fn()}
        isDisabled
        description="Not available yet"
      />,
    );
    for (const radio of screen.getAllByRole('radio')) expect(radio).toBeDisabled();
    expect(screen.getByRole('radiogroup', { name: 'Theme' })).toHaveAccessibleDescription(
      'Not available yet',
    );
  });
});
