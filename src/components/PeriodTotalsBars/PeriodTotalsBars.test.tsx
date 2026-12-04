import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PeriodTotalsBars } from './PeriodTotalsBars';

const totals = [
  { periodId: 'a', startDate: '2026-12-04', beforeCents: 7500, afterCents: 150000 },
  { periodId: 'b', startDate: '2026-12-18', beforeCents: 157500, afterCents: 7500 },
];

describe('PeriodTotalsBars', () => {
  it('lists each paycheck with its bill total before and after', () => {
    render(<PeriodTotalsBars label="Bills per paycheck" totals={totals} />);
    const rows = within(screen.getByRole('list', { name: 'Bills per paycheck' })).getAllByRole(
      'listitem',
    );
    expect(rows.map((row) => row.textContent)).toEqual([
      'Dec 4 paycheck$75.00 now → $1,500.00',
      'Dec 18 paycheck$1,575.00 now → $75.00',
    ]);
  });

  it('shows one amount when nothing changes', () => {
    render(
      <PeriodTotalsBars
        label="Bills"
        totals={[{ periodId: 'a', startDate: '2026-12-04', beforeCents: 500, afterCents: 500 }]}
      />,
    );
    expect(screen.getByRole('listitem')).toHaveTextContent('Dec 4 paycheck$5.00');
  });

  it('sizes the bars against the biggest total', () => {
    const { container } = render(<PeriodTotalsBars label="Bills" totals={totals} />);
    const after = container.querySelectorAll<HTMLElement>('.period-totals-bars__bar--after');
    expect(after[0]?.style.inlineSize).toBe(`${(150000 / 157500) * 100}%`);
  });
});
