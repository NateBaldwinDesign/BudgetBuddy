import type { ConflictRecord } from '../../data/storage/database';
import { describeField } from '../../data/sync/sheetTabs';
import type { SheetProblem } from '../../data/sync/syncEngine';
import type { ConflictChoice } from '../../data/sync/resolveConflict';
import { describeFundingProposal } from '../../data/sync/allowanceFundingConflicts';
import { ConflictCard } from '../../patterns/ConflictCard';
import { SheetNeedsAttention } from '../../patterns/SheetNeedsAttention';
import './SyncIssuesView.css';

export interface SyncIssuesViewProps {
  conflicts: ConflictRecord[];
  needsAttention: SheetProblem[];
  sheetUrl?: string;
  busyConflictId?: string | null;
  onResolve: (conflict: ConflictRecord, choice: ConflictChoice) => void;
}

const nameFromEmail = (email: string) => email.split('@')[0] || 'The other person';

/** "Needs your choice" questions and unreadable sheet rows. Shows nothing when all is well. */
export function SyncIssuesView({
  conflicts,
  needsAttention,
  sheetUrl,
  busyConflictId,
  onResolve,
}: SyncIssuesViewProps) {
  if (conflicts.length === 0 && needsAttention.length === 0) return null;
  return (
    <div className="sync-issues-view">
      {conflicts.length > 0 && (
        <section className="sync-issues-view__group" aria-labelledby="needs-your-choice-heading">
          <h3 id="needs-your-choice-heading">Needs your choice</h3>
          <p>You both changed the same thing at the same time. Pick the version to keep.</p>
          {conflicts.map((conflict) => {
            const ours =
              conflict.field === 'fundingProposal'
                ? { label: 'Funding move', value: describeFundingProposal(conflict.ourValue) }
                : describeField(conflict.entity, conflict.field, conflict.ourValue);
            const theirs =
              conflict.field === 'fundingProposal'
                ? { label: 'Funding move', value: describeFundingProposal(conflict.theirValue) }
                : describeField(conflict.entity, conflict.field, conflict.theirValue);
            return (
              <ConflictCard
                key={conflict.id}
                itemName={conflict.itemName}
                fieldLabel={ours.label}
                ourValue={ours.value}
                theirValue={theirs.value}
                theirName={nameFromEmail(conflict.theirUpdatedBy)}
                isBusy={busyConflictId === conflict.id}
                onKeepMine={() => onResolve(conflict, 'mine')}
                onKeepTheirs={() => onResolve(conflict, 'theirs')}
              />
            );
          })}
        </section>
      )}
      <SheetNeedsAttention problems={needsAttention} sheetUrl={sheetUrl} />
    </div>
  );
}
