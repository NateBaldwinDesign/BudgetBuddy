import { Plus } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { ArchivableList } from '../../components/ArchivableList';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import type { Category } from '../../data/schemas';
import { validateCategoryName } from '../../functions/validateCategoryName';
import './CategoryManager.css';

export interface CategoryManagerProps {
  categories: readonly Category[];
  /** Categories that bills, debts, or allowances use. These can be archived but not removed. */
  usedCategoryIds: ReadonlySet<string>;
  onAdd: (name: string) => void;
  onRename: (category: Category, name: string) => void;
  onSetArchived: (category: Category, archived: boolean) => void;
  onRemove: (category: Category) => void;
  /** Only these categories are listed (e.g. search results). All are listed when left out. */
  visibleIds?: ReadonlySet<string>;
  /** Shown instead of the lists when `visibleIds` leaves nothing to show. */
  emptyState?: ReactNode;
}

type Editing = { mode: 'add' } | { mode: 'edit'; category: Category } | null;

/** The list of categories with add, rename, archive/restore, and remove (only when unused). */
export function CategoryManager({
  categories,
  usedCategoryIds,
  onAdd,
  onRename,
  onSetArchived,
  onRemove,
  visibleIds,
  emptyState,
}: CategoryManagerProps) {
  const [editing, setEditing] = useState<Editing>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const shown = visibleIds
    ? categories.filter((category) => visibleIds.has(category.id))
    : categories;
  const current = editing?.mode === 'edit' ? editing.category : null;
  const isUsed = current ? usedCategoryIds.has(current.id) : false;

  const open = (next: Editing) => {
    setEditing(next);
    setName(next?.mode === 'edit' ? next.category.name : '');
    setError(null);
  };
  const close = () => open(null);

  const handleSave = () => {
    const problem = validateCategoryName(name, categories, current?.id);
    if (problem) {
      setError(problem);
      return;
    }
    if (current) {
      if (name.trim() !== current.name) onRename(current, name.trim());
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

      <ArchivableList
        items={shown}
        label="Categories"
        archivedLabel="Archived categories"
        subtitle={(category) => (usedCategoryIds.has(category.id) ? 'In use' : undefined)}
        onEdit={(category) => open({ mode: 'edit', category })}
        onRestore={(category) => onSetArchived(category, false)}
      />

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
