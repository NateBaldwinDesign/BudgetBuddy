import { beforeEach, describe, expect, it } from 'vitest';
import { applyDisplayPreferences, usePreferencesStore } from './preferencesStore';

describe('display preferences', () => {
  beforeEach(() => {
    localStorage.clear();
    usePreferencesStore.setState({ theme: 'system', contrast: 'system' });
  });

  it('defaults to following the device', () => {
    expect(usePreferencesStore.getState()).toMatchObject({ theme: 'system', contrast: 'system' });
  });

  it.each([
    ['dark', 'more', 'dark', 'more'],
    ['light', 'less', 'light', 'less'],
    ['light', 'normal', 'light', 'normal'],
  ] as const)(
    'theme %s + contrast %s → data-theme=%s data-contrast=%s',
    (theme, contrast, expectedTheme, expectedContrast) => {
      const root = document.createElement('html');
      applyDisplayPreferences(root, { theme, contrast });
      expect(root.getAttribute('data-theme')).toBe(expectedTheme);
      expect(root.getAttribute('data-contrast')).toBe(expectedContrast);
    },
  );

  it('removes the attributes when following the device', () => {
    const root = document.createElement('html');
    root.setAttribute('data-theme', 'dark');
    root.setAttribute('data-contrast', 'more');
    applyDisplayPreferences(root, { theme: 'system', contrast: 'system' });
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(root.hasAttribute('data-contrast')).toBe(false);
  });

  it('remembers choices on this device', () => {
    usePreferencesStore.getState().setTheme('dark');
    usePreferencesStore.getState().setContrast('more');
    expect(JSON.parse(localStorage.getItem('budget-buddy.preferences') ?? '{}')).toMatchObject({
      state: { theme: 'dark', contrast: 'more' },
    });
  });

  it('remembers which paycheck the uneven reminder was hidden for', () => {
    usePreferencesStore.getState().hideBalanceReminder('pay-2026-12-18');
    expect(
      JSON.parse(localStorage.getItem('budget-buddy.preferences') ?? '{}').state,
    ).toMatchObject({ balanceReminderHiddenForPeriodId: 'pay-2026-12-18' });
  });
});
