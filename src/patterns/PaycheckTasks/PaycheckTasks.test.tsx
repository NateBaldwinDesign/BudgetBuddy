import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PaycheckTasks } from './PaycheckTasks';
import type { PaycheckTask } from '../../functions/listPaycheckTasks';

const task: PaycheckTask = {
  id: 'bonus',
  periodId: 'p',
  kind: 'income',
  title: 'Bonus',
  amountCents: 11200,
  date: '2026-12-24',
};
describe('PaycheckTasks', () => {
  it('restores focus to a stable summary target after the last task disappears', async () => {
    const onEmptyFocus = vi.fn();
    const { rerender } = render(
      <PaycheckTasks
        tasks={[task]}
        today="2026-12-20"
        onOpen={vi.fn()}
        onEmptyFocus={onEmptyFocus}
        defaultExpanded
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: /Bonus/ }));
    rerender(
      <PaycheckTasks tasks={[]} today="2026-12-20" onOpen={vi.fn()} onEmptyFocus={onEmptyFocus} />,
    );
    expect(onEmptyFocus).toHaveBeenCalled();
  });
  it('starts collapsed, separates category totals, and opens an item without completing it', async () => {
    const onOpen = vi.fn();
    render(
      <PaycheckTasks
        tasks={[task, { ...task, id: 'trip', kind: 'savings', title: 'Trip', amountCents: 5000 }]}
        today="2026-12-20"
        onOpen={onOpen}
      />,
    );
    expect(screen.getByRole('button', { name: /Still to do/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.getByText(/\$112.00 to receive/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Bonus/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /Still to do/ }));
    await userEvent.click(screen.getByRole('button', { name: /Bonus/ }));
    expect(onOpen).toHaveBeenCalledWith(task);
    expect(screen.getByText(/Expected Dec 24/)).toBeInTheDocument();
  });
  it('hides an empty reminder', () => {
    render(<PaycheckTasks tasks={[]} today="2026-12-20" onOpen={vi.fn()} />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
  it('labels items still open from an earlier paycheck', () => {
    render(
      <PaycheckTasks
        tasks={[
          {
            ...task,
            id: 'trip',
            periodId: 'old',
            kind: 'savings',
            title: 'Trip',
            amountCents: 5000,
          },
          { ...task, id: 'gym', periodId: 'p', kind: 'savings', title: 'Gym', amountCents: 2000 },
        ]}
        earlierPaychecks={{ old: '2026-12-04' }}
        today="2026-12-20"
        onOpen={vi.fn()}
        defaultExpanded
      />,
    );
    expect(screen.getByRole('button', { name: /Trip/ })).toHaveTextContent(
      'Not marked transferred · From Dec 4 paycheck',
    );
    expect(screen.getByRole('button', { name: /Gym/ })).not.toHaveTextContent('From');
  });
});
