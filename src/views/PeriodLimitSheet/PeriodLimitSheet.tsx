import { useEffect, useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { MoneyField } from '../../components/MoneyField';
import type { PayPeriod } from '../../data/schemas';
import {
  applyAllowanceFundingMove,
  hasFundingLoadError,
  listMovableAllowanceFunding,
  previewAllowanceFundingMove,
  type FundingMovePreview,
} from '../../data/stores/allowanceFundingActions';
import { usePayPeriodsStore, useSpendingLimitsStore } from '../../data/stores/entityStores';
import { saveSpendingLimit } from '../../data/stores/spendingActions';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import type { PlainDate } from '../../functions/plainDate';
import './PeriodLimitSheet.css';

export interface LimitSheetAllowance {
  id: string;
  name: string;
  /** Set for monthly allowances: the change applies to this whole month. */
  month?: { label: string; firstPeriodId: string } | undefined;
}

export interface PeriodLimitSheetProps {
  /** The allowance to change; null keeps the sheet closed. */
  allowance: LimitSheetAllowance | null;
  periodId: string;
  /** Start date of the paycheck, e.g. "Dec 18". */
  periodLabel: string;
  today: PlainDate;
  onClose: () => void;
  loadFunding?: typeof listMovableAllowanceFunding;
  reviewMove?: typeof previewAllowanceFundingMove;
  applyMove?: typeof applyAllowanceFundingMove;
}

/**
 * Changes how much one allowance gets for one paycheck (or one month, for monthly allowances),
 * without touching the usual amount. Monthly allowances funded by one paycheck can move that
 * funding to the next or previous paycheck (decision 0056). Any allowance can be skipped with $0.
 */
export function PeriodLimitSheet({ allowance, onClose, ...rest }: PeriodLimitSheetProps) {
  return (
    <BottomSheet
      title={allowance ? allowance.name : ''}
      isOpen={allowance !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      {allowance && (
        <PeriodLimitForm
          key={`${allowance.id}-${rest.periodId}`}
          allowance={allowance}
          onClose={onClose}
          {...rest}
        />
      )}
    </BottomSheet>
  );
}

function useLimitAmount(allowanceId: string, periodId: string | null): number | null {
  return useSpendingLimitsStore(
    (state) =>
      Object.values(state.byId).find(
        (row) => !row.deleted && row.allowanceId === allowanceId && row.periodId === periodId,
      )?.amountCents ?? null,
  );
}

type Candidate = Awaited<ReturnType<typeof listMovableAllowanceFunding>>[number];
type Direction = 'next' | 'previous';
interface MoveOption {
  destination: PayPeriod | null;
  reason: string | null;
}
interface MoveChoices {
  sourceWindowId: string | null;
  source: PayPeriod | null;
  next: MoveOption;
  previous: MoveOption;
}

/** Finds the paycheck that funds the allowance period being viewed, and its neighbors. */
function findMoveChoices(
  candidate: Candidate,
  periods: PayPeriod[],
  viewed: PayPeriod | undefined,
  today: PlainDate,
): MoveChoices {
  const sorted = periods
    .filter((row) => !row.deleted)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const window = viewed
    ? candidate.windows
        .filter((row) => row.startDate <= viewed.startDate)
        .sort((a, b) => a.startDate.localeCompare(b.startDate))
        .at(-1)
    : undefined;
  const source = window ? sorted.find((row) => row.id === window.periodId) : undefined;
  const blocked = candidate.issues[0]?.message ?? null;
  if (!window || !source) {
    const reason =
      blocked ??
      `The paycheck that pays for ${candidate.allowance.name} here has already ended, so this money can’t move.`;
    return {
      sourceWindowId: null,
      source: null,
      next: { destination: null, reason },
      previous: { destination: null, reason },
    };
  }
  const index = sorted.indexOf(source);
  const option = (destination: PayPeriod | undefined, missing: string): MoveOption => {
    if (blocked) return { destination: null, reason: blocked };
    if (!destination) return { destination: null, reason: missing };
    if (destination.status !== 'open' || destination.endDate < today)
      return {
        destination: null,
        reason: `The ${formatShortDate(destination.startDate)} paycheck has already ended. Money can’t move into past paychecks.`,
      };
    return { destination, reason: null };
  };
  return {
    sourceWindowId: window.id,
    source,
    next: option(sorted[index + 1], 'There’s no later paycheck yet.'),
    previous: option(sorted[index - 1], 'There’s no earlier paycheck to move to.'),
  };
}

function PeriodLimitForm({
  allowance,
  periodId,
  periodLabel,
  today,
  onClose,
  loadFunding = listMovableAllowanceFunding,
  reviewMove = previewAllowanceFundingMove,
  applyMove = applyAllowanceFundingMove,
}: Omit<PeriodLimitSheetProps, 'allowance'> & { allowance: LimitSheetAllowance }) {
  const { month } = allowance;
  const periodsById = usePayPeriodsStore((state) => state.byId);
  // undefined while loading; null when this allowance's funding can't move (e.g. split evenly).
  const [candidate, setCandidate] = useState<Candidate | null | undefined>(
    month ? undefined : null,
  );
  const [moving, setMoving] = useState<Direction | null>(null);
  useEffect(() => {
    if (!month) return;
    let active = true;
    loadFunding({ today })
      .then((rows) => {
        if (active) setCandidate(rows.find((row) => row.allowance.id === allowance.id) ?? null);
      })
      .catch(() => {
        if (active) setCandidate(null);
      });
    return () => {
      active = false;
    };
  }, [allowance.id, loadFunding, month, today]);
  const choices = candidate
    ? findMoveChoices(candidate, Object.values(periodsById), periodsById[periodId], today)
    : null;

  const targetPeriodId = month?.firstPeriodId ?? periodId;
  const usual = useLimitAmount(allowance.id, null);
  const own = useLimitAmount(allowance.id, targetPeriodId);
  const [amount, setAmount] = useState<number | null>(own ?? usual);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const save = async (next: number | null) => {
    setIsSaving(true);
    setError(null);
    try {
      await saveSpendingLimit(allowance.id, targetPeriodId, next === usual ? null : next);
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : 'The amount could not be saved. Try again.',
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (moving && choices?.source && choices.sourceWindowId) {
    const destination = choices[moving].destination;
    if (destination)
      return (
        <MoveFundingStep
          allowance={allowance}
          source={choices.source}
          sourceWindowId={choices.sourceWindowId}
          destination={destination}
          today={today}
          reviewMove={reviewMove}
          applyMove={applyMove}
          onBack={() => setMoving(null)}
          onDone={onClose}
        />
      );
  }

  const moveNotes = [
    ...new Set([choices?.previous.reason, choices?.next.reason].filter((note) => note)),
  ];

  return (
    <div className="period-limit-sheet">
      <p className="period-limit-sheet__hint">
        {month
          ? `Only changes ${month.label}. To change every month, use Allowances.`
          : `Only changes the ${periodLabel} paycheck. To change every paycheck, use Allowances.`}
      </p>
      <MoneyField
        label={month ? `${allowance.name} in ${month.label}` : `${allowance.name} this paycheck`}
        valueCents={amount}
        onChange={setAmount}
        description={
          usual === null
            ? 'No usual amount set'
            : `Usually ${formatMoney(usual)}${month ? ' a month' : ''}`
        }
      />
      <div className="period-limit-sheet__actions">
        {error && <p role="alert">{error}</p>}
        <Button
          variant="primary"
          isFullWidth
          isDisabled={isSaving}
          onPress={() => void save(amount)}
        >
          Save
        </Button>
        {choices && (
          <>
            <Button
              variant="secondary"
              isFullWidth
              isDisabled={!choices.next.destination}
              onPress={() => setMoving('next')}
            >
              Move to next paycheck
            </Button>
            <Button
              variant="secondary"
              isFullWidth
              isDisabled={!choices.previous.destination}
              onPress={() => setMoving('previous')}
            >
              Move to previous paycheck
            </Button>
            {moveNotes.map((note) => (
              <p key={note} className="period-limit-sheet__hint">
                {note}
              </p>
            ))}
          </>
        )}
        {candidate !== undefined && (own ?? usual) !== 0 && (
          <Button variant="secondary" isFullWidth onPress={() => void save(0)}>
            {month ? `Skip ${month.label}` : 'Skip this paycheck'}
          </Button>
        )}
        {own !== null && usual !== null && (
          <Button variant="secondary" isFullWidth onPress={() => void save(null)}>
            Use usual amount
          </Button>
        )}
        <Button variant="quiet" isFullWidth onPress={onClose}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

const signedLeft = (cents: number) =>
  cents === 0
    ? 'left unchanged'
    : `${formatMoney(Math.abs(cents))} ${cents > 0 ? 'more' : 'less'} left`;

interface MoveFundingStepProps {
  allowance: LimitSheetAllowance;
  source: PayPeriod;
  sourceWindowId: string;
  destination: PayPeriod;
  today: PlainDate;
  reviewMove: typeof previewAllowanceFundingMove;
  applyMove: typeof applyAllowanceFundingMove;
  onBack: () => void;
  onDone: () => void;
}

/** Previews one allowance's funding move to a neighboring paycheck before saving it. */
function MoveFundingStep({
  allowance,
  source,
  sourceWindowId,
  destination,
  today,
  reviewMove,
  applyMove,
  onBack,
  onDone,
}: MoveFundingStepProps) {
  // A recurring move must stay in its funding month, so crossing months is a one-time move.
  const crossesMonths = source.startDate.slice(0, 7) !== destination.startDate.slice(0, 7);
  const [scope, setScope] = useState<'once' | 'future'>('once');
  const [preview, setPreview] = useState<FundingMovePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(true);
  useEffect(() => {
    let active = true;
    const load = async () => {
      if (hasFundingLoadError())
        throw new Error('Budget data could not be read. Reopen this paycheck and try again.');
      return reviewMove(
        {
          allowanceIds: [allowance.id],
          destinationPeriodId: destination.id,
          sourceWindowIds: { [allowance.id]: sourceWindowId },
          scope,
        },
        { today },
      );
    };
    load()
      .then((next) => {
        if (active) setPreview(next);
      })
      .catch((cause: unknown) => {
        if (active)
          setError(
            cause instanceof Error ? cause.message : 'The move could not be previewed. Try again.',
          );
      })
      .finally(() => {
        if (active) setIsBusy(false);
      });
    return () => {
      active = false;
    };
  }, [allowance.id, destination.id, reviewMove, scope, sourceWindowId, today]);

  const apply = async () => {
    if (!preview) return;
    setIsBusy(true);
    setError(null);
    try {
      await applyMove(preview, { today });
      onDone();
    } catch (cause) {
      setPreview(null);
      setError(cause instanceof Error ? cause.message : 'The move could not be saved. Try again.');
      setIsBusy(false);
    }
  };

  const entry = preview?.proposal.entries.find((row) => row.allowanceId === allowance.id);
  return (
    <div className="period-limit-sheet">
      <p className="period-limit-sheet__hint">
        Moves {allowance.name}’s unused money from the {formatShortDate(source.startDate)} paycheck
        to the {formatShortDate(destination.startDate)} paycheck. Money already spent stays where it
        is.
      </p>
      {crossesMonths ? (
        <p className="period-limit-sheet__hint">
          This move crosses into another month, so it applies just this time.
        </p>
      ) : (
        <ChoiceGroup
          label="Apply this move to"
          value={scope}
          isDisabled={isBusy}
          options={[
            { value: 'once', label: 'Just this time' },
            { value: 'future', label: 'This and future months' },
          ]}
          onChange={(value) => {
            setScope(value);
            setIsBusy(true);
            setPreview(null);
            setError(null);
          }}
        />
      )}
      {isBusy && !preview && <p role="status">Checking the move…</p>}
      {preview && (
        <section className="period-limit-sheet__preview" aria-label="What changes">
          {entry && (
            <p>
              {formatMoney(entry.movableCents)} moves.
              {entry.protectedCents > 0 &&
                ` ${formatMoney(entry.protectedCents)} already spent stays on the ${formatShortDate(source.startDate)} paycheck.`}
            </p>
          )}
          <ul className="period-limit-sheet__impacts">
            {preview.impacts
              .filter(
                (row) =>
                  row.allowancesBeforeCents !== row.allowancesAfterCents ||
                  row.remainingChangeCents !== 0,
              )
              .map((row) => (
                <li key={row.periodId}>
                  {formatShortDate(row.date)} paycheck: allowances{' '}
                  {formatMoney(row.allowancesBeforeCents)} → {formatMoney(row.allowancesAfterCents)}{' '}
                  · {signedLeft(row.remainingChangeCents)}
                </li>
              ))}
          </ul>
        </section>
      )}
      <div className="period-limit-sheet__actions">
        {error && <p role="alert">{error}</p>}
        <Button
          variant="primary"
          isFullWidth
          isDisabled={isBusy || !preview}
          onPress={() => void apply()}
        >
          {isBusy && preview ? 'Moving…' : 'Move'}
        </Button>
        <Button variant="quiet" isFullWidth isDisabled={isBusy && !!preview} onPress={onBack}>
          Back
        </Button>
      </div>
    </div>
  );
}
