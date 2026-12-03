import { DEFAULT_SETTINGS } from '../sync/createBudgetSpreadsheet';
import { useSettingsStore } from './entityStores';

export type SettingKey = keyof typeof DEFAULT_SETTINGS;

/** One shared setting's current value (or its default), re-rendering only when that setting changes. */
export function useSetting(key: SettingKey): string {
  return useSettingsStore((state) => state.byId[key]?.value ?? DEFAULT_SETTINGS[key] ?? '');
}

export async function saveSetting(key: SettingKey, value: string): Promise<void> {
  await useSettingsStore.getState().save({ id: key, value });
}
