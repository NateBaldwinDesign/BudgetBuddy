import { useState } from 'react';
import { Select } from '../../components/Select';
import { TextField } from '../../components/TextField';
import { saveSetting, useSetting } from '../../data/stores/settings';
import { validateWarningLevels, type WarningLevels } from '../../functions/validateWarningLevels';

const BALANCING_OPTIONS = [
  { value: '0', label: 'Never move bills earlier' },
  { value: '1', label: 'Up to 1 paycheck early' },
  { value: '2', label: 'Up to 2 paychecks early' },
  { value: '3', label: 'Up to 3 paychecks early' },
] as const;

const LEVEL_FIELDS = [
  { key: 'info', setting: 'warningInfoPercent', label: 'Heads-up at (%)' },
  { key: 'caution', setting: 'warningCautionPercent', label: 'Warning at (%)' },
  { key: 'danger', setting: 'warningDangerPercent', label: 'Stop at (%)' },
] as const;

function WarningLevelFields() {
  const saved = {
    info: useSetting('warningInfoPercent'),
    caution: useSetting('warningCautionPercent'),
    danger: useSetting('warningDangerPercent'),
  };
  const [draft, setDraft] = useState<Record<keyof WarningLevels, string> | null>(null);
  const values = draft ?? saved;
  const error = draft
    ? validateWarningLevels({
        info: Number(draft.info),
        caution: Number(draft.caution),
        danger: Number(draft.danger),
      })
    : null;

  const handleChange = (key: keyof WarningLevels, value: string) => {
    const next = { ...values, [key]: value };
    setDraft(next);
    const levels = {
      info: Number(next.info),
      caution: Number(next.caution),
      danger: Number(next.danger),
    };
    if (validateWarningLevels(levels)) return;
    for (const field of LEVEL_FIELDS) void saveSetting(field.setting, next[field.key]);
  };

  return (
    <fieldset className="more-page__fieldset">
      <legend>Everyday spending warnings</legend>
      {LEVEL_FIELDS.map((field) => (
        <TextField
          key={field.key}
          label={field.label}
          inputMode="numeric"
          value={values[field.key]}
          onChange={(value) => handleChange(field.key, value)}
        />
      ))}
      {error && (
        <p className="more-page__error" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
}

export function BudgetSettingsSection() {
  const balancingWindow = useSetting('balancingWindow');
  return (
    <section className="more-page__section" aria-labelledby="budget-settings-heading">
      <h2 id="budget-settings-heading">Budget settings</h2>
      <WarningLevelFields />
      <Select
        label="Bill balancing"
        description="How far ahead a bill may be paid when evening out paychecks."
        options={BALANCING_OPTIONS}
        value={balancingWindow as (typeof BALANCING_OPTIONS)[number]['value']}
        onChange={(value) => void saveSetting('balancingWindow', value)}
      />
    </section>
  );
}
