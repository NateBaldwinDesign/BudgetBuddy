import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { usePreferencesStore } from '../../data/stores/preferencesStore';
import { MorePage } from './MorePage';

describe('MorePage', () => {
  beforeEach(() => usePreferencesStore.setState({ theme: 'system', contrast: 'system' }));

  it('saves the chosen theme and contrast', async () => {
    const user = userEvent.setup();
    render(<MorePage />);
    await user.click(screen.getByRole('radio', { name: 'Dark' }));
    await user.click(screen.getByRole('radio', { name: 'High' }));
    expect(usePreferencesStore.getState()).toMatchObject({ theme: 'dark', contrast: 'more' });
  });
});
