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
});
