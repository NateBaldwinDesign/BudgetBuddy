import { useState } from 'react';
import { Button } from '../../components/Button';
import { DateField } from '../../components/DateField';
import { MoneyField } from '../../components/MoneyField';
import type { NewBudgetDetails } from '../../data/sync/setUpNewBudget';
import { isPlainDate } from '../../functions/plainDate';
import './SetupWizard.css';

export type SetupStep = 'welcome' | 'choose' | 'paycheck';

export interface SetupWizardProps {
  onSignIn: () => Promise<void>;
  onStartNew: (details: NewBudgetDetails) => Promise<void>;
  /** Opens Google's file picker. Resolves false if the person closed it without choosing. */
  onOpenShared: () => Promise<boolean>;
  defaultPayday: string;
  initialStep?: SetupStep;
}

const messageFrom = (error: unknown) =>
  error instanceof Error && error.message
    ? error.message
    : 'Something went wrong. Please try again.';

/** First-run setup: sign in, then start a new budget or open the shared one. */
export function SetupWizard({
  onSignIn,
  onStartNew,
  onOpenShared,
  defaultPayday,
  initialStep = 'welcome',
}: SetupWizardProps) {
  const [step, setStep] = useState<SetupStep>(initialStep);
  const [isBusy, setIsBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [nextPayday, setNextPayday] = useState(defaultPayday);
  const [paycheckCents, setPaycheckCents] = useState<number | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ payday?: string; paycheck?: string }>({});

  const run = async (action: () => Promise<void>) => {
    setIsBusy(true);
    setProblem(null);
    try {
      await action();
    } catch (error) {
      setProblem(messageFrom(error));
    } finally {
      setIsBusy(false);
    }
  };

  const handleCreate = () => {
    const errors = {
      payday: isPlainDate(nextPayday) ? undefined : 'Please pick your next payday',
      paycheck: paycheckCents && paycheckCents > 0 ? undefined : 'Please add the paycheck amount',
    };
    setFieldErrors(errors);
    if (errors.payday || errors.paycheck || paycheckCents === null) return;
    void run(() => onStartNew({ nextPayday, paycheckCents }));
  };

  return (
    <div className="setup-wizard">
      {step === 'welcome' && (
        <section className="setup-wizard__step" aria-labelledby="setup-heading">
          <h1 id="setup-heading">Welcome to Budget Buddy</h1>
          <p>
            Your household budget, one paycheck at a time. Everything is saved to a Google Sheet
            that you own.
          </p>
          <p className="setup-wizard__note">
            Budget Buddy can only see the budget spreadsheet it creates or that you choose. Nothing
            else in your Google account.
          </p>
          <Button
            variant="primary"
            isFullWidth
            isPending={isBusy}
            onPress={() =>
              void run(async () => {
                await onSignIn();
                setStep('choose');
              })
            }
          >
            Sign in with Google
          </Button>
        </section>
      )}

      {step === 'choose' && (
        <section className="setup-wizard__step" aria-labelledby="setup-heading">
          <h1 id="setup-heading">Set up your budget</h1>
          <div className="setup-wizard__choices">
            <div className="setup-wizard__choice">
              <Button
                variant="primary"
                isFullWidth
                isDisabled={isBusy}
                onPress={() => setStep('paycheck')}
              >
                Start a new budget
              </Button>
              <p className="setup-wizard__note">Creates a new Google Sheet in your Drive.</p>
            </div>
            <div className="setup-wizard__choice">
              <Button
                isFullWidth
                isPending={isBusy}
                onPress={() =>
                  void run(async () => {
                    await onOpenShared();
                  })
                }
              >
                Open our shared budget
              </Button>
              <p className="setup-wizard__note">
                Your partner already started one and shared it with you.
              </p>
            </div>
          </div>
        </section>
      )}

      {step === 'paycheck' && (
        <section className="setup-wizard__step" aria-labelledby="setup-heading">
          <h1 id="setup-heading">Your paycheck</h1>
          <p>Each paycheck starts a new pay period. You can add other income later.</p>
          <DateField
            label="Next payday"
            value={nextPayday}
            onChange={setNextPayday}
            isRequired
            errorMessage={fieldErrors.payday}
          />
          <MoneyField
            label="Paycheck amount"
            description="After taxes: what lands in the bank"
            valueCents={paycheckCents}
            onChange={setPaycheckCents}
            isRequired
            errorMessage={fieldErrors.paycheck}
          />
          <p className="setup-wizard__note">
            Paid every 2 weeks. You can change this later in Plan.
          </p>
          <div className="setup-wizard__actions">
            <Button isDisabled={isBusy} onPress={() => setStep('choose')}>
              Back
            </Button>
            <Button variant="primary" isPending={isBusy} onPress={handleCreate}>
              Create our budget
            </Button>
          </div>
        </section>
      )}

      {problem && (
        <p className="setup-wizard__problem" role="alert">
          {problem}
        </p>
      )}
    </div>
  );
}
