import { useId, type ReactNode } from 'react';
import { Button } from '../Button';
import { ListRow } from '../ListRow';
import './ArchivableList.css';

export interface ArchivableItem {
  id: string;
  name: string;
  archived: boolean;
}

export interface ArchivableListProps<Item extends ArchivableItem> {
  items: readonly Item[];
  /** Accessible name of the active list, e.g. "Categories". */
  label: string;
  /** Accessible name of the archived list, e.g. "Archived categories". */
  archivedLabel: string;
  onEdit: (item: Item) => void;
  onRestore: (item: Item) => void;
  subtitle?: (item: Item) => string | undefined;
  end?: (item: Item) => ReactNode;
}

const byName = (first: ArchivableItem, second: ArchivableItem) =>
  first.name.localeCompare(second.name);

/** Active items sorted by name (tap to edit), then an "Archived" section with Restore buttons. */
export function ArchivableList<Item extends ArchivableItem>({
  items,
  label,
  archivedLabel,
  onEdit,
  onRestore,
  subtitle,
  end,
}: ArchivableListProps<Item>) {
  const headingId = useId();
  const active = items.filter((item) => !item.archived).sort(byName);
  const archived = items.filter((item) => item.archived).sort(byName);

  return (
    <>
      {active.length > 0 && (
        <ul className="archivable-list__list" aria-label={label}>
          {active.map((item) => (
            <ListRow
              key={item.id}
              title={item.name}
              subtitle={subtitle?.(item)}
              end={end?.(item)}
              onPress={() => onEdit(item)}
            />
          ))}
        </ul>
      )}

      {archived.length > 0 && (
        <section className="archivable-list__archived" aria-labelledby={headingId}>
          <h3 id={headingId}>Archived</h3>
          <p className="archivable-list__hint">Hidden from new choices. Older items keep them.</p>
          <ul className="archivable-list__list" aria-label={archivedLabel}>
            {archived.map((item) => (
              <ListRow
                key={item.id}
                title={item.name}
                isMuted
                end={
                  <Button variant="quiet" onPress={() => onRestore(item)}>
                    Restore
                  </Button>
                }
              />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
