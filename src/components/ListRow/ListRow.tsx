import type { ReactNode } from 'react';
import { Button } from 'react-aria-components';
import './ListRow.css';

export interface ListRowProps {
  title: string;
  /** Smaller second line, e.g. "Due Dec 5 · Auto-pay". */
  subtitle?: ReactNode;
  /** Right-side content, e.g. an amount or a status. */
  end?: ReactNode;
  /** Makes the whole row tappable (e.g. to open details). */
  onPress?: () => void;
  /** Muted look for archived or paid items. */
  isMuted?: boolean;
  /** Left-side control kept outside the tappable area, e.g. a "paid" checkbox. */
  start?: ReactNode;
  /** Right-edge control kept outside the tappable area, e.g. a "more" menu. */
  trailing?: ReactNode;
  /** Extra class on the row, for components built on ListRow (e.g. BillRow's wide layout). */
  className?: string;
}

/** One row in a list: title, optional second line, and optional right-side content. Wrap rows in a <ul>. */
export function ListRow({
  title,
  subtitle,
  end,
  onPress,
  isMuted = false,
  start,
  trailing,
  className,
}: ListRowProps) {
  const content = (
    <>
      <span className="list-row__text">
        <span className="list-row__title">{title}</span>
        {subtitle && <span className="list-row__subtitle">{subtitle}</span>}
      </span>
      {end !== undefined && <span className="list-row__end">{end}</span>}
    </>
  );
  return (
    <li
      className={`list-row${isMuted ? ' list-row--muted' : ''}${start ? ' list-row--with-start' : ''}${trailing ? ' list-row--with-trailing' : ''}${className ? ` ${className}` : ''}`}
    >
      {start}
      {onPress ? (
        <Button className="list-row__body list-row__body--pressable" onPress={onPress}>
          {content}
        </Button>
      ) : (
        <div className="list-row__body">{content}</div>
      )}
      {trailing}
    </li>
  );
}
