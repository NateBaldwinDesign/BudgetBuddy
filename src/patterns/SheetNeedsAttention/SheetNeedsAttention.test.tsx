import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SheetNeedsAttention } from './SheetNeedsAttention';

describe('SheetNeedsAttention', () => {
  it('shows nothing when every row is fine', () => {
    const { container } = render(<SheetNeedsAttention problems={[]} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('lists each problem row with its tab and row number, and links to the sheet', () => {
    render(
      <SheetNeedsAttention
        problems={[{ tab: 'Bills', rowNumber: 4, message: 'Amount: expected a number' }]}
        sheetUrl="https://docs.google.com/spreadsheets/d/abc"
      />,
    );
    expect(screen.getByRole('heading', { name: 'Sheet needs attention' })).toBeInTheDocument();
    expect(screen.getByRole('listitem')).toHaveTextContent('Bills, row 4Amount: expected a number');
    expect(screen.getByRole('link', { name: 'Open the spreadsheet' })).toHaveAttribute(
      'href',
      'https://docs.google.com/spreadsheets/d/abc',
    );
  });

  it('groups the same problem on many rows into one line with row ranges', () => {
    const noId = 'ID: this row has no ID, so the app cannot use it.';
    const rows = [...[5, 6, 7, 8, 9, 12], ...Array.from({ length: 990 }, (_, i) => i + 20)];
    render(
      <SheetNeedsAttention
        problems={[
          ...rows.map((rowNumber) => ({ tab: 'Categories', rowNumber, message: noId })),
          { tab: 'Settings', rowNumber: 3, message: noId },
        ]}
      />,
    );
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('Categories, rows 5–9, 12, 20–1009 (996 rows)');
    expect(items[0]).toHaveTextContent(noId);
    expect(items[1]).toHaveTextContent('Settings, row 3');
  });
});
