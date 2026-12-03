import { ChoiceGroup } from '../../components/ChoiceGroup';
import {
  usePreferencesStore,
  type ContrastPreference,
  type ThemePreference,
} from '../../data/stores/preferencesStore';
import './MorePage.css';

const THEME_OPTIONS = [
  { value: 'system', label: 'Match device' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
] as const satisfies readonly { value: ThemePreference; label: string }[];

const CONTRAST_OPTIONS = [
  { value: 'system', label: 'Match device' },
  { value: 'normal', label: 'Regular' },
  { value: 'more', label: 'High' },
  { value: 'less', label: 'Low' },
] as const satisfies readonly { value: ContrastPreference; label: string }[];

export function MorePage() {
  const theme = usePreferencesStore((state) => state.theme);
  const contrast = usePreferencesStore((state) => state.contrast);
  const setTheme = usePreferencesStore((state) => state.setTheme);
  const setContrast = usePreferencesStore((state) => state.setContrast);

  return (
    <>
      <h1>More</h1>
      <section className="more-page__section" aria-labelledby="display-heading">
        <h2 id="display-heading">Display</h2>
        <ChoiceGroup label="Theme" options={THEME_OPTIONS} value={theme} onChange={setTheme} />
        <ChoiceGroup
          label="Contrast"
          options={CONTRAST_OPTIONS}
          value={contrast}
          onChange={setContrast}
        />
      </section>
    </>
  );
}

export default MorePage;
