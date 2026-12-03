import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ListRow } from './ListRow';

describe('ListRow', () => {
  it('shows title, second line, and end content as a plain row', () => {
    render(
      <ul>
        <ListRow title="Internet" subtitle="Due Dec 5" end="$89.99" />
      </ul>,
    );
    expect(screen.getByRole('listitem')).toHaveTextContent('InternetDue Dec 5$89.99');
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('is one tappable button when it has an action', async () => {
    const onPress = vi.fn();
    render(
      <ul>
        <ListRow title="Internet" onPress={onPress} />
      </ul>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Internet' }));
    expect(onPress).toHaveBeenCalled();
  });
});
