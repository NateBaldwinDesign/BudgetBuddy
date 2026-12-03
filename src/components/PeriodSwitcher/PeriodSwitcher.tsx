import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useRef } from 'react';
import { formatDateRange } from '../../functions/formatShortDate';
import { IconButton } from '../IconButton';
import './PeriodSwitcher.css';

export interface PeriodRange {
  id: string;
  startDate: string;
  endDate: string;
}

export interface PeriodSwitcherProps {
  /** Sorted oldest first. */
  periods: readonly PeriodRange[];
  value: string;
  onChange: (periodId: string) => void;
  /** The period containing today, labeled "This paycheck". */
  currentId?: string;
}

const SWIPE_DISTANCE = 60;

function describePosition(index: number, currentIndex: number): string {
  if (currentIndex < 0 || index === currentIndex)
    return index === currentIndex ? 'This paycheck' : '';
  if (index === currentIndex + 1) return 'Next paycheck';
  if (index === currentIndex - 1) return 'Last paycheck';
  return index > currentIndex ? 'Upcoming' : 'Past';
}

/** Steps between pay periods with arrow buttons or a sideways swipe. */
export function PeriodSwitcher({ periods, value, onChange, currentId }: PeriodSwitcherProps) {
  const swipeStart = useRef<{ x: number; y: number } | null>(null);
  const index = periods.findIndex((period) => period.id === value);
  const period = periods[index];
  const previous = periods[index - 1];
  const next = periods[index + 1];
  const currentIndex = periods.findIndex((item) => item.id === currentId);

  const handlePointerUp = (event: React.PointerEvent) => {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start) return;
    const deltaX = event.clientX - start.x;
    const deltaY = event.clientY - start.y;
    if (Math.abs(deltaX) < SWIPE_DISTANCE || Math.abs(deltaY) > Math.abs(deltaX)) return;
    const target = deltaX < 0 ? next : previous;
    if (target) onChange(target.id);
  };

  return (
    <nav
      className="period-switcher"
      aria-label="Pay periods"
      onPointerDown={(event) => {
        swipeStart.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => {
        swipeStart.current = null;
      }}
    >
      <IconButton
        label="Previous pay period"
        icon={ChevronLeft}
        isDisabled={!previous}
        onPress={() => previous && onChange(previous.id)}
      />
      <div className="period-switcher__label" aria-live="polite">
        <span className="period-switcher__dates">
          {period ? formatDateRange(period.startDate, period.endDate) : 'No pay periods yet'}
        </span>
        <span className="period-switcher__position">{describePosition(index, currentIndex)}</span>
      </div>
      <IconButton
        label="Next pay period"
        icon={ChevronRight}
        isDisabled={!next}
        onPress={() => next && onChange(next.id)}
      />
    </nav>
  );
}
