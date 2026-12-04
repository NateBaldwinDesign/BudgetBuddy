import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ListFinder, type ListFinderProps } from './ListFinder';

const setup = (props: Partial<ListFinderProps> = {}) => {
  const handlers = { onSearchChange: vi.fn(), onClear: vi.fn() };
  render(
    <ListFinder
      searchLabel="Search bills"
      search=""
      shownCount={3}
      totalCount={3}
      isNarrowed={false}
      {...handlers}
      {...props}
    >
      <p>Filter controls</p>
    </ListFinder>,
  );
  return handlers;
};

describe('ListFinder', () => {
  it('reports what you type and shows the filter controls', async () => {
    const { onSearchChange } = setup();
    await userEvent.type(screen.getByRole('searchbox', { name: 'Search bills' }), 'r');
    expect(onSearchChange).toHaveBeenCalledWith('r');
    expect(screen.getByText('Filter controls')).toBeInTheDocument();
  });

  it('says nothing and offers no Clear when the list is not narrowed', () => {
    setup();
    expect(screen.getByRole('status')).toHaveTextContent('');
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument();
  });

  it('announces how many match and can clear everything', async () => {
    const { onClear } = setup({ isNarrowed: true, shownCount: 1, totalCount: 3 });
    expect(screen.getByRole('status')).toHaveTextContent('Showing 1 of 3');
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(onClear).toHaveBeenCalled();
  });
});
