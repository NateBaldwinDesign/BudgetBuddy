import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SAMPLE_CATEGORIES, SAMPLE_REVIEW } from './fixtures';
import { ImportReview } from './ImportReview';

const setup = () => {
  const onImport = vi.fn();
  render(
    <ImportReview review={SAMPLE_REVIEW} categories={SAMPLE_CATEGORIES} onImport={onImport} />,
  );
  return onImport;
};

describe('ImportReview', () => {
  it('starts with the suggested items checked', () => {
    setup();
    expect(screen.getByRole('checkbox', { name: /Fiber Co/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Gym/ })).not.toBeChecked();
    expect(screen.getByText(/Already in Budget Buddy/)).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: /Groceries/ })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Date night/ })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: /Checking/ })).toBeChecked();
  });

  it('imports only the checked items, creating unknown categories by default', async () => {
    const onImport = setup();
    await userEvent.click(screen.getByRole('checkbox', { name: /Date night/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Import 4 items' }));
    expect(onImport).toHaveBeenCalledWith({
      bills: [expect.objectContaining({ name: 'Fiber Co' })],
      limits: [{ categoryName: 'Groceries', amountCents: 100000 }],
      planned: [{ name: 'Date night', categoryName: 'Misc', amountCents: 10000 }],
      locations: [{ nickname: 'Checking', balanceCents: 250000 }],
      categoryMatches: SAMPLE_REVIEW.categoryMatches,
    });
  });

  it('lets us match an unknown category to an existing one', async () => {
    const onImport = setup();
    const section = screen.getByRole('region', { name: 'Categories to match' });
    await userEvent.click(within(section).getByRole('button', { name: /Fitness/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Misc' }));
    await userEvent.click(screen.getByRole('button', { name: /Import/ }));
    expect(onImport.mock.calls[0]?.[0].categoryMatches.Fitness).toBe('c-misc');
  });

  it('can’t import nothing', async () => {
    setup();
    for (const name of [/Fiber Co/, /Groceries/, /Checking/])
      await userEvent.click(screen.getByRole('checkbox', { name }));
    expect(screen.getByRole('button', { name: 'Import 0 items' })).toBeDisabled();
  });
});
