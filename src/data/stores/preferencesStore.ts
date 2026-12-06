import { create } from 'zustand';
import { persist } from 'zustand/middleware';

export type ThemePreference = 'system' | 'light' | 'dark';
export type ContrastPreference = 'system' | 'normal' | 'more' | 'less';

export interface DisplayPreferences {
  theme: ThemePreference;
  contrast: ContrastPreference;
}

interface PreferencesState extends DisplayPreferences {
  setTheme: (theme: ThemePreference) => void;
  setContrast: (contrast: ContrastPreference) => void;
  /** The paycheck the "Some paychecks are uneven" banner was hidden for. */
  balanceReminderHiddenForPeriodId: string | null;
  hideBalanceReminder: (periodId: string) => void;
}

/** App-level UI settings only (no budget data). Kept in localStorage on this device. */
export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      theme: 'system',
      contrast: 'system',
      setTheme: (theme) => set({ theme }),
      setContrast: (contrast) => set({ contrast }),
      balanceReminderHiddenForPeriodId: null,
      hideBalanceReminder: (periodId) => set({ balanceReminderHiddenForPeriodId: periodId }),
    }),
    {
      name: 'budget-buddy.preferences',
      version: 1,
      partialize: ({ theme, contrast, balanceReminderHiddenForPeriodId }) => ({
        theme,
        contrast,
        balanceReminderHiddenForPeriodId,
      }),
    },
  ),
);

/** Sets data-theme / data-contrast on the root element (removed when following the device). */
export function applyDisplayPreferences(root: HTMLElement, preferences: DisplayPreferences): void {
  if (preferences.theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', preferences.theme);

  if (preferences.contrast === 'system') root.removeAttribute('data-contrast');
  else root.setAttribute('data-contrast', preferences.contrast);
}
