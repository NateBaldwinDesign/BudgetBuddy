import { useEffect, useId, useRef } from 'react';
import { Disclosure, DisclosurePanel, Heading } from 'react-aria-components';
import { Button } from '../../components/Button';
import { ListRow } from '../../components/ListRow';
import { formatMoney } from '../../functions/formatMoney';
import { formatShortDate } from '../../functions/formatShortDate';
import type { PaycheckTask } from '../../functions/listPaycheckTasks';
import type { PlainDate } from '../../functions/plainDate';
import './PaycheckTasks.css';

export interface PaycheckTasksProps {
  tasks: readonly PaycheckTask[];
  today: PlainDate;
  /** Start dates of earlier paychecks whose unfinished items appear here, by paycheck id. */
  earlierPaychecks?: Readonly<Record<string, PlainDate>>;
  defaultExpanded?: boolean;
  isLoading?: boolean;
  error?: string | null;
  onOpen: (task: PaycheckTask) => void;
  onRetry?: () => void;
  onEmptyFocus?: () => void;
}

const GROUPS = [
  ['bill', 'Bills due'],
  ['income', 'Money to receive'],
  ['savings', 'Savings to transfer'],
  ['funding', 'Set-asides to transfer'],
  ['checkFunding', 'Transfer statuses to check'],
] as const;

const fromLabel = (startDate: PlainDate | undefined) =>
  startDate ? `From ${formatShortDate(startDate)} paycheck` : null;

export function PaycheckTasks({
  tasks,
  today,
  earlierPaychecks = {},
  defaultExpanded = false,
  isLoading = false,
  error,
  onOpen,
  onRetry,
  onEmptyFocus,
}: PaycheckTasksProps) {
  const triggerId = useId();
  const previousCount = useRef(tasks.length);
  useEffect(() => {
    if (tasks.length < previousCount.current && document.activeElement === document.body) {
      if (tasks.length === 0 && !isLoading && !error) onEmptyFocus?.();
      else document.getElementById(triggerId)?.focus();
    }
    previousCount.current = tasks.length;
  }, [tasks.length, triggerId, isLoading, error, onEmptyFocus]);
  if (tasks.length === 0 && !isLoading && !error) return null;
  const sum = (kinds: PaycheckTask['kind'][]) =>
    tasks.reduce((total, task) => total + (kinds.includes(task.kind) ? task.amountCents : 0), 0);
  const amounts = [
    sum(['income']) > 0 && `${formatMoney(sum(['income']))} to receive`,
    sum(['savings', 'funding']) > 0 && `${formatMoney(sum(['savings', 'funding']))} to transfer`,
    sum(['bill']) > 0 && `${formatMoney(sum(['bill']))} bills due`,
    tasks.some((task) => task.kind === 'checkFunding') &&
      `${tasks.filter((task) => task.kind === 'checkFunding').length} to check`,
  ].filter(Boolean);
  return (
    <Disclosure className="paycheck-tasks" defaultExpanded={defaultExpanded}>
      <Heading className="paycheck-tasks__heading">
        <Button id={triggerId} slot="trigger" variant="quiet" isFullWidth>
          Still to do
          {tasks.length > 0 ? ` · ${tasks.length} ${tasks.length === 1 ? 'item' : 'items'}` : ''}
        </Button>
      </Heading>
      {amounts.length > 0 && <p className="paycheck-tasks__amounts">{amounts.join(' · ')}</p>}
      {isLoading && <p>Loading reminders…</p>}
      {error && (
        <>
          <p role="alert">{error}</p>
          {onRetry && <Button onPress={onRetry}>Retry reminders</Button>}
        </>
      )}
      <DisclosurePanel className="paycheck-tasks__panel">
        {GROUPS.map(([kind, label]) => {
          const group = tasks.filter((task) => task.kind === kind);
          if (group.length === 0) return null;
          return (
            <section key={kind} aria-label={label}>
              <h4>{label}</h4>
              <ul>
                {group.map((task) => (
                  <ListRow
                    key={task.id}
                    title={task.title}
                    subtitle={[
                      kind === 'income'
                        ? `${task.date > today ? 'Expected' : 'Not received'} ${formatShortDate(task.date)}`
                        : kind === 'bill'
                          ? `Due ${formatShortDate(task.date)}`
                          : kind === 'checkFunding'
                            ? 'Check whether this money was moved'
                            : 'Not marked transferred',
                      fromLabel(earlierPaychecks[task.periodId]),
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    end={formatMoney(task.amountCents)}
                    onPress={() => onOpen(task)}
                  />
                ))}
              </ul>
            </section>
          );
        })}
      </DisclosurePanel>
    </Disclosure>
  );
}
