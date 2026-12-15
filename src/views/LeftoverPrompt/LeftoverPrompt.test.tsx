import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LeftoverPrompt, type LeftoverPromptProps } from './LeftoverPrompt';

const goals = [
  { id: 'trip', name: 'Beach trip' },
  { id: 'rainy', name: 'Rainy day' },
];
const setup = (props: Partial<LeftoverPromptProps> = {}) => {
  const onDecide = vi.fn();
  const onLater = vi.fn();
  render(
    <LeftoverPrompt
      startDate="2026-12-04"
      endDate="2026-12-17"
      leftoverCents={21200}
      goals={goals}
      onDecide={onDecide}
      onLater={onLater}
      {...props}
    />,
  );
  return { onDecide, onLater };
};

describe('LeftoverPrompt', () => {
  it('requires review or an explicit continue choice when tasks remain', async () => {
    const onReview = vi.fn();
    const { onDecide } = setup({ unfinishedCount: 2, onReview });
    expect(screen.getByText(/2 items still need your attention/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Review' }));
    expect(onReview).toHaveBeenCalled();
    expect(onDecide).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Continue anyway' }));
    expect(onDecide).toHaveBeenCalledWith({ choice: 'rolled' });
  });
  it('says how much is left and rolls it over by default', async () => {
    const { onDecide } = setup();
    expect(screen.getByRole('dialog', { name: 'Dec 4 – Dec 17 is done' })).toBeInTheDocument();
    expect(screen.getByText(/You have \$212\.00 left/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onDecide).toHaveBeenCalledWith({ choice: 'rolled' });
  });

  it('moves it to the savings goal we pick', async () => {
    const { onDecide } = setup();
    await userEvent.click(screen.getByRole('radio', { name: 'Save it' }));
    await userEvent.click(screen.getByRole('button', { name: /Savings goal/ }));
    await userEvent.click(screen.getByRole('option', { name: 'Rainy day' }));
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onDecide).toHaveBeenCalledWith({ choice: 'saved', goalId: 'rainy' });
  });

  it('offers to start a savings goal when we have none', async () => {
    const { onDecide } = setup({ goals: [] });
    await userEvent.click(screen.getByRole('radio', { name: 'Save it' }));
    expect(screen.getByText(/start a “Savings” goal/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onDecide).toHaveBeenCalledWith({ choice: 'saved', goalId: null });
  });

  it('can leave the money where it is', async () => {
    const { onDecide } = setup();
    await userEvent.click(screen.getByRole('radio', { name: 'Leave it' }));
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onDecide).toHaveBeenCalledWith({ choice: 'left' });
  });

  it('explains a shortfall and offers to carry it or leave it', async () => {
    const { onDecide } = setup({ leftoverCents: -4000 });
    expect(screen.getByText(/We were short by \$40\.00/)).toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: 'Save it' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Leave it' }));
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onDecide).toHaveBeenCalledWith({ choice: 'left' });
  });

  it('just confirms when nothing is left', async () => {
    const { onDecide } = setup({ leftoverCents: 0 });
    expect(screen.getByText(/Nothing left over/)).toBeInTheDocument();
    expect(screen.queryByRole('radio')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(onDecide).toHaveBeenCalledWith({ choice: 'left' });
  });

  it('closing it means "ask me later"', async () => {
    const { onDecide, onLater } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onLater).toHaveBeenCalled();
    expect(onDecide).not.toHaveBeenCalled();
  });
});
