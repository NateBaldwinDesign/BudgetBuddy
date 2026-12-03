import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FileDropField } from './FileDropField';

describe('FileDropField', () => {
  it('passes chosen files on', async () => {
    const onFiles = vi.fn();
    const { container } = render(
      <FileDropField label="Old pay-period tabs" acceptedFileTypes={['.csv']} onFiles={onFiles} />,
    );
    expect(screen.getByRole('button', { name: 'Choose files' })).toBeInTheDocument();
    const input = container.querySelector('input[type="file"]');
    const file = new File(['a,b'], 'tab.csv', { type: 'text/csv' });
    if (input instanceof HTMLInputElement) await userEvent.upload(input, file);
    expect(onFiles).toHaveBeenCalledWith([file]);
  });

  it('shows an error message', () => {
    render(
      <FileDropField
        label="Old pay-period tabs"
        onFiles={vi.fn()}
        errorMessage="That file couldn’t be read"
      />,
    );
    expect(screen.getByText('That file couldn’t be read')).toBeInTheDocument();
  });
});
