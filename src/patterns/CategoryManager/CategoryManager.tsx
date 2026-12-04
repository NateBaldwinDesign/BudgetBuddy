import { Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ListRow } from '../../components/ListRow';
import { MoneyField } from '../../components/MoneyField';
import { Switch } from '../../components/Switch';
import { TextField } from '../../components/TextField';
import type { Category } from '../../data/schemas';
import { formatMoney } from '../../functions/formatMoney';
import { validateCategoryName } from '../../functions/validateCategoryName';
import './CategoryManager.css';

export interface CategoryManagerProps {
  categories: readonly Category[];
  /** Categories that bills, debts, purchases, or limits use. These can be archived but not removed. */
  usedCategoryIds: ReadonlySet<string>;
  /**
   * The usual amount is only passed when `usualAmounts` is given, and `flexible` only when
   * `onSetFlexible` is.
   */
  onAdd: (name: string, usualAmountCents?: number | null, flexible?: boolean) => void;
  onRename: (category: Category, name: string) => void;
  onSetArchived: (category: Category, archived: boolean) => void;
  onRemove: (category: Category) => void;
  /** Each category's usual amount to spend per paycheck. Giving this shows and edits the amounts. */
  usualAmounts?: ReadonlyMap<string, number>;
  onSetUsualAmount?: (category: Category, amountCents: number | null) => void;
  /** Giving this shows and edits whether a category is flexible (trimmed first when money is short). */
  onSetFlexible?: (category: Category, flexible: boolean) => void;
  /** Only these categories are listed (e.g. search results). All are listed when left out. */
  visibleIds?: ReadonlySet<string>;
  /** Shown instead of the lists when `visibleIds` leaves nothing to show. */
  emptyState?: ReactNode;
}

type Editing = { mode: 'add' } | { mode: 'edit'; category: Category } | null;

const byName = (first: Category, second: Category) => first.name.localeCompare(second.name);

/** The list of categories with add, rename, archive/restore, and remove (only when unused). */
export function CategoryManager({
  categories,
  usedCategoryIds,
  onAdd,
  onRename,
  onSetArchived,
  onRemove,
  usualAmounts,
  onSetUsualAmount,
  onSetFlexible,
  visibleIds,
  emptyState,
}: CategoryManagerProps) {
  const [editing, setEditing] = useState<Editing>(null);
  const [name, setName] = useState('');
  const [usual, setUsual] = useState<number | null>(null);
  const [flexible, setFlexible] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shown = visibleIds
    ? categories.filter((category) => visibleIds.has(category.id))
    : categories;
  const active = shown.filter((category) => !category.archived).sort(byName);
  const archived = shown.filter((category) => category.archived).sort(byName);
  const current = editing?.mode === 'edit' ? editing.category : null;
  const isUsed = current ? usedCategoryIds.has(current.id) : false;

  const open = (next: Editing) => {
    setEditing(next);
    setName(next?.mode === 'edit' ? next.category.name : '');
    setUsual(next?.mode === 'edit' ? (usualAmounts?.get(next.category.id) ?? null) : null);
    setFlexible(next?.mode === 'edit' ? next.category.flexible : false);
    setError(null);
  };
  const close = () => open(null);
  const usualAmountText = (categoryId: string) => {
    if (!usualAmounts) return undefined;
    const amount = usualAmounts.get(categoryId);
    return amount === undefined ? 'Not set' : formatMoney(amount);
  };

  const subtitle = (category: Category) => {
    const parts = [
      onSetFlexible && category.flexible ? 'Flexible' : null,
      usedCategoryIds.has(category.id) ? 'In use' : null,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(' · ') : undefined;
  };

  const handleSave = () => {
    const problem = validateCategoryName(name, categories, current?.id);
    if (problem) {
      setError(problem);
      return;
    }
    if (current) {
      if (name.trim() !== current.name) onRename(current, name.trim());
      if (usualAmounts && usual !== (usualAmounts.get(current.id) ?? null)) {
        onSetUsualAmount?.(current, usual);
      }
      if (onSetFlexible && flexible !== current.flexible) onSetFlexible(current, flexible);
    } else if (onSetFlexible) {
      onAdd(name.trim(), usualAmounts ? usual : undefined, flexible);
    } else if (usualAmounts) {
      onAdd(name.trim(), usual);
    } else {
      onAdd(name.trim());
    }
    close();
  };

  return (
    <div className="category-manager">
      <Button variant="primary" onPress={() => open({ mode: 'add' })}>
        <Plus aria-hidden="true" size={20} /> Add a category
      </Button>

      {shown.length === 0 && emptyState}

      {active.length > 0 && (
        <ul className="category-manager__list" aria-label="Categories">
          {active.map((category) => (
            <ListRow
              key={category.id}
              title={category.name}
              subtitle={subtitle(category)}
              end={usualAmountText(category.id)}
              onPress={() => open({ mode: 'edit', category })}
            />
          ))}
        </ul>
      )}

      {archived.length > 0 && (
        <section
          className="category-manager__archived"
          aria-labelledby="archived-categories-heading"
        >
          <h3 id="archived-categories-heading">Archived</h3>
          <p className="category-manager__hint">Hidden from new choices. Older items keep them.</p>
          <ul className="category-manager__list" aria-label="Archived categories">
            {archived.map((category) => (
              <ListRow
                key={category.id}
                title={category.name}
                isMuted
                end={
                  <Button variant="quiet" onPress={() => onSetArchived(category, false)}>
                    Restore
                  </Button>
                }
              />
            ))}
          </ul>
        </section>
      )}

      <BottomSheet
        title={current ? 'Edit category' : 'Add a category'}
        isOpen={editing !== null}
        onOpenChange={(isOpen) => !isOpen && close()}
        footer={
          <>
            <Button onPress={close}>Cancel</Button>
            <Button variant="primary" onPress={handleSave}>
              Save
            </Button>
          </>
        }
      >
        <TextField
          label="Name"
          value={name}
          onChange={(next) => {
            setName(next);
            setError(null);
          }}
          errorMessage={error ?? undefined}
        />
        {usualAmounts && (
          <MoneyField
            label="Usual amount each paycheck"
            valueCents={usual}
            onChange={setUsual}
            description="Changes this paycheck and future ones. Leave empty for no allowance."
          />
        )}
        {onSetFlexible && (
          <div className="category-manager__flexible">
            <Switch label="Flexible" isSelected={flexible} onChange={setFlexible} />
            <p className="category-manager__hint">
              Fun money, like dates or eating out. When a paycheck runs short, we’ll suggest
              trimming flexible allowances first. Must-haves, like groceries, stay as they are.
            </p>
          </div>
        )}
        {current && (
          <div className="category-manager__danger-zone">
            {isUsed ? (
              <>
                <p className="category-manager__hint">
                  This category is in use, so it can be archived instead of removed.
                </p>
                <Button
                  onPress={() => {
                    onSetArchived(current, true);
                    close();
                  }}
                >
                  Archive
                </Button>
              </>
            ) : (
              <Button
                variant="danger"
                onPress={() => {
                  onRemove(current);
                  close();
                }}
              >
                Remove
              </Button>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}
