import { Wallet } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'wouter';
import { useShallow } from 'zustand/react/shallow';
import { Button } from '../../components/Button';
import { EmptyState } from '../../components/EmptyState';
import { ListRow } from '../../components/ListRow';
import type { MoneyLocation } from '../../data/schemas';
import { useMoneyLocationsStore } from '../../data/stores/entityStores';
import { listVisible } from '../../data/stores/listPeriods';
import { formatMoney } from '../../functions/formatMoney';
import { LocationSheet } from './LocationSheet';
import './MoneyLocationsPage.css';

export function MoneyLocationsPage() {
  const locations = useMoneyLocationsStore(
    useShallow((state) => listVisible(state.byId).filter((row) => !row.periodId)),
  );
  // undefined = closed, null = adding a new place.
  const [editing, setEditing] = useState<MoneyLocation | null | undefined>(undefined);
  const totalCents = locations.reduce((sum, location) => sum + location.balanceCents, 0);
  const addButton = (
    <Button variant="primary" onPress={() => setEditing(null)}>
      Add a place
    </Button>
  );

  return (
    <>
      <Link href="/more">← More</Link>
      <h1>Where our money is</h1>
      <p className="money-locations-page__note">
        Nickname and balance only — never account numbers. Update balances whenever you check.
      </p>
      {locations.length === 0 ? (
        <EmptyState
          icon={<Wallet />}
          title="No places yet"
          message="Add checking, savings, or a cash jar to see everything in one total."
          action={addButton}
        />
      ) : (
        <>
          <p className="money-locations-page__total">Total: {formatMoney(totalCents)}</p>
          <ul className="money-locations-page__list" aria-label="Places">
            {locations.map((location) => (
              <ListRow
                key={location.id}
                title={location.nickname}
                subtitle={location.countsTowardBudget ? undefined : 'Not in the bank check'}
                end={formatMoney(location.balanceCents)}
                onPress={() => setEditing(location)}
              />
            ))}
          </ul>
          {addButton}
        </>
      )}
      {editing !== undefined && (
        <LocationSheet location={editing} onClose={() => setEditing(undefined)} />
      )}
    </>
  );
}

export default MoneyLocationsPage;
