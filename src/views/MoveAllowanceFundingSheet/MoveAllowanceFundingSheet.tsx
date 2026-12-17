import { useEffect, useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { Checkbox } from '../../components/Checkbox';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { Select } from '../../components/Select';
import { usePayPeriodsStore } from '../../data/stores/entityStores';
import {
  applyAllowanceFundingMove,
  hasFundingLoadError,
  listMovableAllowanceFunding,
  previewAllowanceFundingMove,
  type FundingMovePreview,
} from '../../data/stores/allowanceFundingActions';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import type { PlainDate } from '../../functions/plainDate';
import './MoveAllowanceFundingSheet.css';

export interface MoveAllowanceFundingSheetProps {
  periodId: string;
  today: PlainDate;
  onClose: () => void;
  loadFunding?: typeof listMovableAllowanceFunding;
  reviewMove?: typeof previewAllowanceFundingMove;
  applyMove?: typeof applyAllowanceFundingMove;
}

/** A move is reviewed and saved as one complete command, never as independent amount edits. */
export function MoveAllowanceFundingSheet({
  periodId,
  today,
  onClose,
  loadFunding = listMovableAllowanceFunding,
  reviewMove = previewAllowanceFundingMove,
  applyMove = applyAllowanceFundingMove,
}: MoveAllowanceFundingSheetProps) {
  const periodsById = usePayPeriodsStore((state) => state.byId);
  const periods = Object.values(periodsById)
    .filter((row) => !row.deleted && row.status === 'open' && row.endDate >= today)
    .sort((a, b) => a.startDate.localeCompare(b.startDate));
  const [candidates, setCandidates] = useState<
    Awaited<ReturnType<typeof listMovableAllowanceFunding>>
  >([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<string[]>([]);
  const [sourceWindowIds, setSourceWindowIds] = useState<Record<string, string>>({});
  const [destinationPeriodId, setDestinationPeriodId] = useState<string | null>(periodId);
  const [scope, setScope] = useState<'once' | 'future'>('once');
  const [preview, setPreview] = useState<FundingMovePreview | null>(null);
  useEffect(() => {
    let active = true;
    void loadFunding({ today })
      .then((rows) => {
        if (!active) return;
        setCandidates(rows);
        const month = periodsById[periodId]?.startDate.slice(0, 7);
        setSourceWindowIds(
          Object.fromEntries(
            rows.map(({ allowance, windows }) => [
              allowance.id,
              (windows.find((window) => window.month === month) ?? windows[0])?.id ?? '',
            ]),
          ),
        );
        setIsLoading(false);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(
          cause instanceof Error
            ? cause.message
            : 'Funding could not be read. Reopen this paycheck and try again.',
        );
        setIsLoading(false);
      });
    return () => {
      active = false;
    };
    // The first source selection is anchored to the paycheck on opening, not refreshed over user input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadFunding, periodId, today]);
  const invalidate = () => {
    setPreview(null);
    setError(null);
  };
  const review = async () => {
    if (!destinationPeriodId) return;
    setIsBusy(true);
    setError(null);
    try {
      if (hasFundingLoadError())
        throw new Error(
          'Budget data could not be read. Reopen this paycheck before moving funding.',
        );
      setPreview(
        await reviewMove(
          { allowanceIds: selected, destinationPeriodId, sourceWindowIds, scope },
          { today },
        ),
      );
    } catch (cause) {
      setPreview(null);
      setError(
        cause instanceof Error ? cause.message : 'The move could not be previewed. Try again.',
      );
    } finally {
      setIsBusy(false);
    }
  };
  const apply = async () => {
    if (!preview) return;
    setIsBusy(true);
    setError(null);
    try {
      await applyMove(preview, { today });
      onClose();
    } catch (cause) {
      setPreview(null);
      setError(
        cause instanceof Error
          ? cause.message
          : 'Funding could not be saved. Review the move and try again.',
      );
    } finally {
      setIsBusy(false);
    }
  };
  const signedChange = (cents: number) =>
    cents === 0 ? 'No change' : `${formatMoney(Math.abs(cents))} ${cents > 0 ? 'more' : 'less'}`;
  const paycheckDate = (id: string | null) => {
    const period = id ? periodsById[id] : undefined;
    return period ? formatShortDate(period.startDate) : 'Paycheck missing — review again';
  };
  return (
    <BottomSheet
      title="Move allowance funding"
      isOpen
      onOpenChange={(open) => {
        if (!open && !isBusy) onClose();
      }}
      footer={
        <>
          <Button isDisabled={isBusy} onPress={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            isDisabled={isBusy || isLoading || selected.length === 0 || !destinationPeriodId}
            onPress={() => void (preview ? apply() : review())}
          >
            {isBusy ? 'Working…' : preview ? 'Move funding' : 'Review move'}
          </Button>
        </>
      }
    >
      <div className="move-allowance-funding-sheet">
        <p>
          Move unused monthly funding, not money already spent. Select one or several allowances.
        </p>
        {isLoading && <p role="status">Loading allowance funding…</p>}
        {!isLoading && candidates.length === 0 && (
          <p>
            No eligible monthly allowances. Only allowances funded by one paycheck can move here.
          </p>
        )}
        {candidates.map(({ allowance, windows, issues }) => {
          const window = windows.find((row) => row.id === sourceWindowIds[allowance.id]);
          const used = window?.lots.reduce((sum, lot) => sum + lot.usedCents, 0) ?? 0;
          return (
            <div key={allowance.id} className="move-allowance-funding-sheet__allowance">
              <Checkbox
                label={allowance.name}
                isSelected={selected.includes(allowance.id)}
                isDisabled={isBusy || windows.length === 0 || issues.length > 0}
                description={
                  window
                    ? `${formatMoney(window.amountCents)} planned · ${formatMoney(used)} already used · ${formatMoney(window.amountCents - used)} available to move`
                    : 'No current open or future funding available.'
                }
                onChange={(checked) => {
                  invalidate();
                  setSelected(
                    checked
                      ? [...selected, allowance.id]
                      : selected.filter((id) => id !== allowance.id),
                  );
                }}
              />
              {issues.map((issue, index) => (
                <p key={index} role="alert">
                  {issue.message} Open More → Sync issues to review the proposals.
                </p>
              ))}
              {selected.includes(allowance.id) && (
                <Select
                  label={`${allowance.name} funding to move`}
                  value={sourceWindowIds[allowance.id] ?? null}
                  isDisabled={isBusy}
                  options={windows.map((row) => ({
                    value: row.id,
                    label: `${row.month} funding — ${formatShortDate(row.startDate)}`,
                  }))}
                  onChange={(value) => {
                    invalidate();
                    if (value) setSourceWindowIds({ ...sourceWindowIds, [allowance.id]: value });
                  }}
                />
              )}
            </div>
          );
        })}
        <Select
          label="Move funding to"
          value={destinationPeriodId}
          isDisabled={isBusy || isLoading}
          options={periods.map((row) => ({
            value: row.id,
            label: `${formatShortDate(row.startDate)} paycheck`,
          }))}
          onChange={(value) => {
            invalidate();
            setDestinationPeriodId(value);
          }}
        />
        <ChoiceGroup
          label="Apply this move to"
          value={scope}
          isDisabled={isBusy || isLoading}
          options={[
            { value: 'once', label: 'Just this funding' },
            { value: 'future', label: 'This and future funding' },
          ]}
          onChange={(value) => {
            invalidate();
            setScope(value);
          }}
          description="Future funding stays once per calendar month. Unused limits do not accumulate."
        />
        {!navigator.onLine && (
          <p role="status">Offline. A valid move saves on this device and waits to sync.</p>
        )}
        {preview && (
          <section
            className="move-allowance-funding-sheet__preview"
            aria-label="Funding move preview"
          >
            <h3>Review the move</h3>
            <p>Earlier paychecks and recorded purchase charges stay unchanged.</p>
            {preview.proposal.entries.map((entry) => (
              <div key={entry.allowanceId}>
                <h4>
                  {candidates.find((row) => row.allowance.id === entry.allowanceId)?.allowance.name}
                </h4>
                <p>
                  {paycheckDate(entry.sourcePeriodId)} → {paycheckDate(destinationPeriodId)}
                </p>
                <p>
                  {formatMoney(entry.movableCents)} moves; {formatMoney(entry.protectedCents)}{' '}
                  already used stays at its original source.
                </p>
                {scope === 'future' && (
                  <p>
                    {preview.proposal.placement === 'first'
                      ? '1st'
                      : preview.proposal.placement === 'second'
                        ? '2nd'
                        : 'Last'}{' '}
                    paycheck each month. Next funding:{' '}
                    {(preview.nextDates[entry.allowanceId] ?? []).map(formatShortDate).join(', ')}.
                  </p>
                )}
              </div>
            ))}
            {preview.impacts
              .filter(
                (row) =>
                  row.allowancesBeforeCents !== row.allowancesAfterCents ||
                  row.carryoverChangeCents !== 0 ||
                  row.remainingChangeCents !== 0,
              )
              .map((row) => (
                <div key={row.periodId}>
                  <h4>{formatShortDate(row.date)} paycheck</h4>
                  <p>
                    Allowances: {formatMoney(row.allowancesBeforeCents)} →{' '}
                    {formatMoney(row.allowancesAfterCents)}
                  </p>
                  <p>From last paycheck: {signedChange(row.carryoverChangeCents)}</p>
                  <p>Left in paycheck: {signedChange(row.remainingChangeCents)}</p>
                </div>
              ))}
            <p>
              Moving funding does not create money. A later balance can stay unchanged because its
              lower allowance deduction is offset by less carryover.
            </p>
          </section>
        )}
        {error && <p role="alert">{error}</p>}
      </div>
    </BottomSheet>
  );
}
