import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useLocation } from 'wouter';
import { ActionMenu, type ActionMenuItem } from '../../components/ActionMenu';
import { Button } from '../../components/Button';
import { usePayPeriodsStore } from '../../data/stores/entityStores';
import { useMiniBudgetCards } from '../../data/stores/miniBudgetCards';
import type { PlainDate } from '../../functions/plainDate';
import { OneTimeBillSheet } from '../OneTimeBillSheet';
import { PurchaseSheet } from '../PurchaseSheet';

export interface AddMenuProps {
  /** The paycheck being viewed. */
  periodId: string;
  today: PlainDate;
  /** Opens the page's own "Add one-off income" sheet. */
  onAddMoneyIn: () => void;
}

type OpenSheet = 'purchase' | 'savings' | 'bill' | null;

/** The floating "Add" button: log a purchase, a savings transfer, a one-time bill, or money in. */
export function AddMenu({ periodId, today, onAddMoneyIn }: AddMenuProps) {
  const [, navigate] = useLocation();
  const [openSheet, setOpenSheet] = useState<OpenSheet>(null);
  const period = usePayPeriodsStore((state) => state.byId[periodId]);
  const miniBudgets = useMiniBudgetCards(periodId);
  const hasEnded = period !== undefined && period.endDate < today;
  const billDueDate = period && today < period.startDate ? period.startDate : today;

  const items: ActionMenuItem[] = [
    { id: 'purchase', label: 'Purchase', onAction: () => setOpenSheet('purchase') },
    { id: 'savings', label: 'Transfer to savings', onAction: () => setOpenSheet('savings') },
    ...(hasEnded
      ? []
      : [{ id: 'bill', label: 'One-time bill', onAction: () => setOpenSheet('bill') }]),
    ...miniBudgets.map(({ allowanceId, name }) => ({
      id: `mini-${allowanceId}`,
      label: `Add money to ${name}`,
      onAction: () => navigate(`/allowances/${allowanceId}`),
    })),
    { id: 'money-in', label: 'Money in', onAction: onAddMoneyIn },
  ];

  return (
    <>
      <ActionMenu
        label="Add"
        placement="top end"
        items={items}
        trigger={
          <Button variant="floating">
            <Plus aria-hidden size={20} /> Add
          </Button>
        }
      />
      <PurchaseSheet
        isOpen={openSheet === 'purchase' || openSheet === 'savings'}
        purchase={null}
        initialKind={openSheet === 'savings' ? 'savings' : 'purchase'}
        today={today}
        onClose={() => setOpenSheet(null)}
      />
      <OneTimeBillSheet
        isOpen={openSheet === 'bill'}
        defaultDueDate={billDueDate}
        onClose={() => setOpenSheet(null)}
      />
    </>
  );
}
