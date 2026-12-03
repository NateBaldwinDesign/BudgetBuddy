import { Button } from '../../components/Button';
import './ConflictCard.css';

export interface ConflictCardProps {
  itemName: string;
  fieldLabel: string;
  ourValue: string;
  theirValue: string;
  /** Who made the other change, e.g. "Sarah" or their email. */
  theirName: string;
  onKeepMine: () => void;
  onKeepTheirs: () => void;
  isBusy?: boolean;
}

/** Both of us changed the same thing differently. Shows both versions and lets us pick one. */
export function ConflictCard({
  itemName,
  fieldLabel,
  ourValue,
  theirValue,
  theirName,
  onKeepMine,
  onKeepTheirs,
  isBusy = false,
}: ConflictCardProps) {
  return (
    <article className="conflict-card" aria-label={`${itemName}: ${fieldLabel}`}>
      <h3 className="conflict-card__title">
        {itemName} <span className="conflict-card__field">· {fieldLabel}</span>
      </h3>
      <div className="conflict-card__choices">
        <div className="conflict-card__choice">
          <p className="conflict-card__who">Your change</p>
          <p className="conflict-card__value">{ourValue}</p>
          <Button variant="secondary" isFullWidth isDisabled={isBusy} onPress={onKeepMine}>
            Keep mine
          </Button>
        </div>
        <div className="conflict-card__choice">
          <p className="conflict-card__who">{theirName}’s change (saved now)</p>
          <p className="conflict-card__value">{theirValue}</p>
          <Button variant="secondary" isFullWidth isDisabled={isBusy} onPress={onKeepTheirs}>
            Keep theirs
          </Button>
        </div>
      </div>
    </article>
  );
}
