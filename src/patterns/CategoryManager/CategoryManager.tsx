import { Plus } from 'lucide-react';
import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { ListRow } from '../../components/ListRow';
import { MoneyField } from '../../components/MoneyField';
import { TextField } from '../../components/TextField';
import type { Category } from '../../data/schemas';
import { formatMoney } from '../../functions/formatMoney';
import { validateCategoryName } from '../../functions/validateCategoryName';
import './CategoryManager.css';

export interface CategoryManagerProps {
  categories: readonly Category[];
  /** Categories that bills, debts, purchases, or limits use. These can be archived but not removed. */
  usedCategoryIds: ReadonlySet<string>;
  /** The usual amount is only passed when `usualAmounts` is given. */
  onAdd: (name: string, usualAmountCents?: number | null) => void;
  onRename: (category: Category, name: string) => void;
  onSetArchived: (category: Category, archived: boolean) => void;
  onRemove: (category: Category) => void;
  /** Each category's usual amount to spend per paycheck. Giving this shows and edits the amounts. */
  usualAmounts?: ReadonlyMap<string, number>;
  onSetUsualAmount?: (category: Category, amountCents: number | null) => void;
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
}: CategoryManagerProps) {
  const [editing, setEditing] = useState<Editing>(null);
  const [name, setName] = useState('');
  const [usual, setUsual] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const active = categories.filter((category) => !category.archived).sort(byName);
  const archived = categories.filter((category) => category.archived).sort(byName);
  const current = editing?.mode === 'edit' ? editing.category : null;
  const isUsed = current ? usedCategoryIds.has(current.id) : false;

  const open = (next: Editing) => {
    setEditing(next);
    setName(next?.mode === 'edit' ? next.category.name : '');
    setUsual(next?.mode === 'edit' ? (usualAmounts?.get(next.category.id) ?? null) : null);
    setError(null);
  };
  const close = () => open(null);
  const usualAmountText = (categoryId: string) => {
    if (!usualAmounts) return undefined;
    const amount = usualAmounts.get(categoryId);
    return amount === undefined ? 'Not set' : formatMoney(amount);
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

      <ul className="category-manager__list" aria-label="Categories">
        {active.map((category) => (
          <ListRow
            key={category.id}
            title={category.name}
            subtitle={usedCategoryIds.has(category.id) ? 'In use' : undefined}
            end={usualAmountText(category.id)}
            onPress={() => open({ mode: 'edit', category })}
          />
        ))}
      </ul>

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
