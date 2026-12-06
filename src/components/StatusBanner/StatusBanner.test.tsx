import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Button } from '../Button';
import { StatusBanner } from './StatusBanner';

describe('StatusBanner', () => {
  it('names the level and lists the reasons', () => {
    render(
      <StatusBanner level="danger" reasons={['Phone is late', 'Gas is at or over its limit']} />,
    );
    const banner = screen.getByRole('region', { name: 'Danger zone' });
    expect(banner).toHaveTextContent('Phone is late');
    expect(banner).toHaveTextContent('Gas is at or over its limit');
  });

  it('reassures when on track', () => {
    render(<StatusBanner level="onTrack" reasons={[]} />);
    expect(screen.getByRole('region', { name: 'On track' })).toHaveTextContent(
      'Bills are covered and spending is within limits.',
    );
  });

  it('can show its own title, message, and action', async () => {
    const onPress = vi.fn();
    render(
      <StatusBanner
        level="watch"
        reasons={[]}
        title="Some paychecks are uneven"
        message="Move a few bills now."
        action={<Button onPress={onPress}>Review and balance paychecks now</Button>}
      />,
    );
    const banner = screen.getByRole('region', { name: 'Some paychecks are uneven' });
    expect(banner).toHaveTextContent('Move a few bills now.');
    await userEvent.click(screen.getByRole('button', { name: 'Review and balance paychecks now' }));
    expect(onPress).toHaveBeenCalled();
  });

  it('can be one line with a hide button', async () => {
    const onDismiss = vi.fn();
    render(
      <StatusBanner
        level="watch"
        reasons={['Not shown when compact']}
        title="Some paychecks are uneven"
        isCompact
        action={<Button>Review</Button>}
        onDismiss={onDismiss}
      />,
    );
    const banner = screen.getByRole('region', { name: 'Some paychecks are uneven' });
    expect(banner).not.toHaveTextContent('Not shown when compact');
    expect(screen.getByRole('button', { name: 'Review' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Hide' }));
    expect(onDismiss).toHaveBeenCalled();
  });
});
