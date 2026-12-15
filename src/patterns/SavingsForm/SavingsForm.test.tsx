import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SavingsForm } from './SavingsForm';

describe('SavingsForm', () => {
  it('defaults to planned and saves without implying a bank transfer', async () => {
    const onSubmit = vi.fn();
    render(
      <SavingsForm
        goals={[{ id: 'trip', name: 'Trip' }]}
        today="2026-12-20"
        initialValues={{ goalId: 'trip', amountCents: 2500 }}
        onSubmit={onSubmit}
      />,
    );
    expect(screen.getByRole('radio', { name: /Planned/ })).toBeChecked();
    await userEvent.click(screen.getByRole('button', { name: 'Save transfer' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ isTransferred: false, amountCents: 2500 }),
    );
  });

  it('requires an explicit status choice after changing a transferred amount', async () => {
    const onSubmit = vi.fn();
    render(
      <SavingsForm
        goals={[{ id: 'trip', name: 'Trip' }]}
        today="2026-12-20"
        initialValues={{ goalId: 'trip', amountCents: 2500, isTransferred: true }}
        onSubmit={onSubmit}
      />,
    );
    await userEvent.clear(screen.getByLabelText('Amount'));
    await userEvent.type(screen.getByLabelText('Amount'), '4000');
    await userEvent.click(screen.getByRole('button', { name: 'Save transfer' }));
    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Choose whether the revised amount has been transferred.',
    );
    await userEvent.click(screen.getByRole('radio', { name: /Planned/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Save transfer' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ amountCents: 4000, isTransferred: false }),
    );
  });
});
