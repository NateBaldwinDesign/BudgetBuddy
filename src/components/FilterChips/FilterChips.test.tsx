import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FilterChips } from './FilterChips';

const options = [
  { id: 'all', label: 'All', count: 3 },
  { id: 'paid', label: 'Paid', count: 1 },
] as const;

describe('FilterChips', () => {
  it('shows each chip with its count and marks the chosen one', () => {
    render(<FilterChips label="Show bills" options={options} value="all" onChange={() => {}} />);
    expect(screen.getByRole('radio', { name: 'All 3' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Paid 1' })).not.toBeChecked();
  });

  it('reports the chip that was tapped', async () => {
    const onChange = vi.fn();
    render(<FilterChips label="Show bills" options={options} value="all" onChange={onChange} />);
    await userEvent.click(screen.getByRole('radio', { name: 'Paid 1' }));
    expect(onChange).toHaveBeenCalledWith('paid');
  });

  it('can start with nothing chosen and show its label on screen', () => {
    render(
      <FilterChips
        label="Category"
        isLabelVisible
        options={options}
        value={null}
        onChange={() => {}}
      />,
    );
    expect(screen.getByText('Category')).toBeVisible();
    expect(screen.getByRole('radiogroup', { name: 'Category' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'All 3' })).not.toBeChecked();
  });

  describe('when there is not enough room', () => {
    let fieldWidth = 0;
    let resize = () => {};
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    function setUp(initialWidth: number) {
      fieldWidth = initialWidth;
      vi.stubGlobal(
        'ResizeObserver',
        class {
          constructor(callback: () => void) {
            resize = callback;
          }
          observe() {}
          disconnect() {}
        },
      );
      vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => fieldWidth);
      vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(300);
    }

    it('switches to a picker, and back to chips when there is room again', () => {
      setUp(200);
      const onChange = vi.fn();
      render(
        <FilterChips
          label="Category"
          isLabelVisible
          collapseWhenNarrow
          options={options}
          value="paid"
          onChange={onChange}
        />,
      );
      expect(screen.queryByRole('radio')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Paid \(1\)/ })).toBeInTheDocument();

      fieldWidth = 400;
      act(() => resize());
      expect(screen.getByRole('radio', { name: 'Paid 1' })).toBeChecked();
    });

    it('keeps the chips when they fit', () => {
      setUp(400);
      render(
        <FilterChips
          label="Category"
          isLabelVisible
          collapseWhenNarrow
          options={options}
          value="all"
          onChange={() => {}}
        />,
      );
      expect(screen.getByRole('radio', { name: 'All 3' })).toBeChecked();
    });
  });
});
