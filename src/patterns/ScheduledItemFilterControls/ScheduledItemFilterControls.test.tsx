import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { NO_SCHEDULED_ITEM_FILTERS } from '../../functions/filterScheduledItems';
import { ScheduledItemFilterControls } from './ScheduledItemFilterControls';

const categories = [{ id: 'car', name: 'Car' }];

describe('ScheduledItemFilterControls', () => {
  it('shows Type only when asked', () => {
    const { rerender } = render(
      <ScheduledItemFilterControls
        filters={NO_SCHEDULED_ITEM_FILTERS}
        onChange={() => {}}
        categories={categories}
      />,
    );
    expect(screen.queryByRole('radiogroup', { name: 'Type' })).not.toBeInTheDocument();
    rerender(
      <ScheduledItemFilterControls
        filters={NO_SCHEDULED_ITEM_FILTERS}
        onChange={() => {}}
        categories={categories}
        showType
      />,
    );
    expect(screen.getByRole('radiogroup', { name: 'Type' })).toBeInTheDocument();
  });

  it('hides Category when asked (debts have no categories)', () => {
    render(
      <ScheduledItemFilterControls
        filters={NO_SCHEDULED_ITEM_FILTERS}
        onChange={() => {}}
        categories={categories}
        showCategory={false}
      />,
    );
    expect(screen.queryByRole('button', { name: /Category/ })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /How often/ })).toBeInTheDocument();
  });

  it('reports each choice', async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(
      <ScheduledItemFilterControls
        filters={NO_SCHEDULED_ITEM_FILTERS}
        onChange={onChange}
        categories={categories}
        showType
      />,
    );
    await user.click(screen.getByRole('radio', { name: 'Planned expenses' }));
    expect(onChange).toHaveBeenLastCalledWith({ kind: 'plannedExpense' });
    await user.click(screen.getByRole('radio', { name: 'Auto-pay' }));
    expect(onChange).toHaveBeenLastCalledWith({ payMethod: 'autoPay' });
    await user.click(screen.getByRole('button', { name: /Category/ }));
    await user.click(screen.getByRole('option', { name: 'Car' }));
    expect(onChange).toHaveBeenLastCalledWith({ categoryId: 'car' });
    await user.click(screen.getByRole('button', { name: /How often/ }));
    await user.click(screen.getByRole('option', { name: 'One time' }));
    expect(onChange).toHaveBeenLastCalledWith({ frequency: 'once' });
  });
});
