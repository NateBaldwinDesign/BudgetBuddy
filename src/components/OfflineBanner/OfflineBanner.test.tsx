import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OfflineBanner } from './OfflineBanner';

describe('OfflineBanner', () => {
  it('explains that changes are kept when offline', () => {
    render(<OfflineBanner isOnline={false} />);
    expect(screen.getByRole('status')).toHaveTextContent(/offline/i);
    expect(screen.getByRole('status')).toHaveTextContent(/saved on this device/i);
  });

  it('shows nothing when online', () => {
    const { container } = render(<OfflineBanner isOnline />);
    expect(container).toBeEmptyDOMElement();
  });
});
