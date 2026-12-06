import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { SetupWizard, type SetupWizardProps } from './SetupWizard';

function setup(overrides: Partial<SetupWizardProps> = {}) {
  const props: SetupWizardProps = {
    onSignIn: vi.fn(() => Promise.resolve()),
    onStartNew: vi.fn(() => Promise.resolve()),
    onOpenShared: vi.fn(() => Promise.resolve(true)),
    defaultPayday: '2026-12-04',
    ...overrides,
  };
  render(<SetupWizard {...props} />);
  return props;
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name });

describe('SetupWizard', () => {
  it('goes welcome → sign in → new budget → paycheck → create', async () => {
    const props = setup();
    await heading('Welcome to Budget Buddy');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }));
    expect(props.onSignIn).toHaveBeenCalled();

    await heading('Set up your budget');
    await userEvent.click(screen.getByRole('button', { name: 'Start a new budget' }));

    await heading('Your paycheck');
    expect(screen.getByLabelText(/Next payday/)).toHaveValue('2026-12-04');
    await userEvent.type(screen.getByRole('textbox', { name: /Paycheck amount/ }), '3,20000');
    await userEvent.click(screen.getByRole('button', { name: 'Create our budget' }));
    expect(props.onStartNew).toHaveBeenCalledWith({
      nextPayday: '2026-12-04',
      paycheckCents: 320000,
    });
  });

  it('asks for the paycheck amount before creating', async () => {
    const props = setup({ initialStep: 'paycheck' });
    await userEvent.click(screen.getByRole('button', { name: 'Create our budget' }));
    expect(screen.getByText('Please add the paycheck amount')).toBeInTheDocument();
    expect(props.onStartNew).not.toHaveBeenCalled();
  });

  it('can go back from the paycheck step', async () => {
    setup({ initialStep: 'paycheck' });
    await userEvent.click(screen.getByRole('button', { name: 'Back' }));
    await heading('Set up your budget');
  });

  it('opens the shared budget', async () => {
    const props = setup({ initialStep: 'choose' });
    await userEvent.click(screen.getByRole('button', { name: 'Open our shared budget' }));
    expect(props.onOpenShared).toHaveBeenCalled();
  });

  it('stays on the step and explains when something fails', async () => {
    setup({ onSignIn: () => Promise.reject(new Error('Google sign-in was not completed.')) });
    await userEvent.click(screen.getByRole('button', { name: 'Sign in with Google' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Google sign-in was not completed.');
    expect(
      screen.getByRole('heading', { level: 1, name: 'Welcome to Budget Buddy' }),
    ).toBeInTheDocument();
  });
});
