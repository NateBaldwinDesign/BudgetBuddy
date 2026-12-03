import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
});
