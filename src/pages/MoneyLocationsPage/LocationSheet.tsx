import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { MoneyField } from '../../components/MoneyField';
import { Switch } from '../../components/Switch';
import { TextField } from '../../components/TextField';
import type { MoneyLocation } from '../../data/schemas';
import { removeMoneyLocation, saveMoneyLocation } from '../../data/stores/savingsActions';

/** Add or update one place our money is kept. */
export function LocationSheet({
  location,
  onClose,
}: {
  /** The place to edit, or null to add one. */
  location: MoneyLocation | null;
  onClose: () => void;
}) {
  const [nickname, setNickname] = useState(location?.nickname ?? '');
  const [balanceCents, setBalanceCents] = useState<number | null>(location?.balanceCents ?? null);
  const [countsTowardBudget, setCountsTowardBudget] = useState(
    location?.countsTowardBudget ?? true,
  );
  const [showErrors, setShowErrors] = useState(false);

  const save = () => {
    if (nickname.trim() === '') {
      setShowErrors(true);
      return;
    }
    void saveMoneyLocation({
      ...(location && { id: location.id }),
      nickname: nickname.trim(),
      balanceCents: balanceCents ?? 0,
      countsTowardBudget,
    });
    onClose();
  };

  return (
    <BottomSheet
      title={location ? location.nickname : 'Add a place'}
      isOpen
      onOpenChange={(isOpen) => {
        if (!isOpen) onClose();
      }}
      footer={
        <Button variant="primary" isFullWidth onPress={save}>
          Save
        </Button>
      }
    >
      <div className="money-locations-page__form">
        <TextField
          label="Nickname"
          description="For example “Joint checking” or “Cash jar”. Never an account number."
          value={nickname}
          onChange={setNickname}
          isRequired
          {...(showErrors && nickname.trim() === '' && { errorMessage: 'Give it a nickname.' })}
        />
        <MoneyField
          label="Balance"
          valueCents={balanceCents}
          onChange={setBalanceCents}
          allowNegative
        />
        <Switch
          label="Count in the bank check"
          isSelected={countsTowardBudget}
          onChange={setCountsTowardBudget}
        />
        <p className="money-locations-page__hint">
          The Paycheck page compares these places with what this paycheck still needs. Turn off for
          savings you don’t spend from.
        </p>
        {location && (
          <Button
            variant="danger"
            onPress={() => {
              void removeMoneyLocation(location.id);
              onClose();
            }}
          >
            Remove
          </Button>
        )}
      </div>
    </BottomSheet>
  );
}
