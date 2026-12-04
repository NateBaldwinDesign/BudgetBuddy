import { useMemo, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ChoiceGroup } from '../../components/ChoiceGroup';
import { MoneyField } from '../../components/MoneyField';
import {
  useCategories,
  usePurchasesStore,
  useSpendingLimitsStore,
} from '../../data/stores/entityStores';
import { saveSpendingLimit } from '../../data/stores/spendingActions';
import { formatMoney } from '../../functions/formatMoney';
import { sortCategoriesByUse } from '../../functions/sortCategoriesByUse';
import './LimitsSheet.css';

type AppliesTo = 'all' | 'period';
type Edits = Record<AppliesTo, Record<string, number | null>>;

export interface LimitsSheetProps {
  isOpen: boolean;
  /** The pay period shown, for "This paycheck only" limits. */
  periodId: string;
  onClose: () => void;
}

/** Edit spending limits: the usual amount for every paycheck, or a one-time amount for this one. */
export function LimitsSheet({ isOpen, periodId, onClose }: LimitsSheetProps) {
  const categories = useCategories();
  const purchases = usePurchasesStore(useShallow((state) => Object.values(state.byId)));
  const ordered = useMemo(
    () => sortCategoriesByUse(categories, purchases),
    [categories, purchases],
  );
  const limits = useSpendingLimitsStore(useShallow((state) => Object.values(state.byId)));
  const [appliesTo, setAppliesTo] = useState<AppliesTo>('all');
  const [edits, setEdits] = useState<Edits>({ all: {}, period: {} });

  const savedAmount = (categoryId: string, mode: AppliesTo): number | null =>
    limits.find(
      (limit) =>
        !limit.deleted &&
        limit.categoryId === categoryId &&
        limit.periodId === (mode === 'all' ? null : periodId),
    )?.amountCents ?? null;

  const valueOf = (categoryId: string): number | null =>
    categoryId in edits[appliesTo]
      ? (edits[appliesTo][categoryId] ?? null)
      : savedAmount(categoryId, appliesTo);

  const close = () => {
    setEdits({ all: {}, period: {} });
    setAppliesTo('all');
    onClose();
  };

  const handleSave = async () => {
    const changes = (['all', 'period'] as const).flatMap((mode) =>
      Object.entries(edits[mode])
        .filter(([categoryId, amount]) => amount !== savedAmount(categoryId, mode))
        .map(([categoryId, amount]) =>
          saveSpendingLimit(categoryId, mode === 'all' ? null : periodId, amount),
        ),
    );
    await Promise.all(changes);
    close();
  };

  return (
    <BottomSheet
      title="Everyday spending"
      isOpen={isOpen}
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <div className="limits-sheet">
        <ChoiceGroup
          label="Applies to"
          options={[
            { value: 'all', label: 'Every paycheck' },
            { value: 'period', label: 'This paycheck only' },
          ]}
          value={appliesTo}
          onChange={setAppliesTo}
        />
        <p className="limits-sheet__hint">
          {appliesTo === 'all'
            ? 'Leave a category blank for no limit.'
            : 'Leave blank to use the usual limit.'}
        </p>
        <div className="limits-sheet__fields">
          {ordered.map((category) => {
            const usual = savedAmount(category.id, 'all');
            return (
              <MoneyField
                key={`${appliesTo}-${category.id}`}
                label={category.name}
                valueCents={valueOf(category.id)}
                onChange={(amount) =>
                  setEdits((current) => ({
                    ...current,
                    [appliesTo]: { ...current[appliesTo], [category.id]: amount },
                  }))
                }
                {...(appliesTo === 'period' &&
                  usual !== null && { description: `Usually ${formatMoney(usual)}` })}
              />
            );
          })}
        </div>
        <div className="limits-sheet__actions">
          <Button variant="primary" isFullWidth onPress={() => void handleSave()}>
            Save limits
          </Button>
          <Button variant="quiet" isFullWidth onPress={close}>
            Cancel
          </Button>
        </div>
      </div>
    </BottomSheet>
  );
}
