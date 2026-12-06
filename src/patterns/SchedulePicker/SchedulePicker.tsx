import { useState } from 'react';
import type { Schedule } from '../../data/schemas';
import { DateField } from '../../components/DateField';
import { Select } from '../../components/Select';
import { TextField } from '../../components/TextField';
import { describeSchedule } from '../../functions/describeSchedule';
import {
  createScheduleForChoice,
  getScheduleChoice,
  SCHEDULE_CHOICES,
} from '../../functions/scheduleChoice';
import './SchedulePicker.css';

export interface SchedulePickerProps {
  label?: string;
  value: Schedule;
  onChange: (schedule: Schedule) => void;
  /** Used as the start date when the current schedule doesn't have one. */
  fallbackDate: string;
}

const DAY_OPTIONS = Array.from({ length: 31 }, (_, index) => ({
  value: String(index + 1),
  label: String(index + 1),
}));
const WEEK_OPTIONS = [
  { value: '1', label: 'First' },
  { value: '2', label: 'Second' },
  { value: '3', label: 'Third' },
  { value: '4', label: 'Fourth' },
  { value: '-1', label: 'Last' },
];
const WEEKDAY_OPTIONS = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
].map((label, index) => ({ value: String(index), label }));

const toWeek = (value: string) => Number(value) as 1 | 2 | 3 | 4 | -1;

/** A count box that can be cleared while typing; only whole numbers in range are passed on. */
function EveryField({
  label,
  every,
  max,
  onChange,
}: {
  label: string;
  every: number;
  max?: number;
  onChange: (every: number) => void;
}) {
  const [text, setText] = useState(String(every));
  const [lastEvery, setLastEvery] = useState(every);
  const parsed = Number.parseInt(text, 10);
  // Picking "Quarterly" or "Yearly" from the list changes the count from outside.
  if (every !== lastEvery) {
    setLastEvery(every);
    if (parsed !== every) setText(String(every));
  }
  const isValid = (count: number) => count >= 1 && (max === undefined || count <= max);
  return (
    <TextField
      label={label}
      type="number"
      inputMode="numeric"
      value={text}
      errorMessage={
        isValid(parsed) || text === ''
          ? undefined
          : max === undefined
            ? 'Enter 1 or more'
            : `Enter a number from 1 to ${max}`
      }
      onChange={(next) => {
        setText(next);
        const count = Number.parseInt(next, 10);
        if (isValid(count)) onChange(count);
      }}
    />
  );
}

/** Picks how often something repeats, with a plain-English summary underneath. */
export function SchedulePicker({
  label = 'How often',
  value,
  onChange,
  fallbackDate,
}: SchedulePickerProps) {
  return (
    <fieldset className="schedule-picker">
      <legend className="schedule-picker__legend">{label}</legend>
      <Select
        label="Repeats"
        options={SCHEDULE_CHOICES}
        value={getScheduleChoice(value)}
        onChange={(choice) => onChange(createScheduleForChoice(choice, value, fallbackDate))}
      />
      {value.kind === 'interval' && (
        <>
          <EveryField
            key={value.unit}
            label={value.unit === 'week' ? 'Every how many weeks' : 'Every how many days'}
            every={value.every}
            onChange={(every) => onChange({ ...value, every })}
          />
          <DateField
            label="First date"
            value={value.startDate}
            onChange={(startDate) => startDate && onChange({ ...value, startDate })}
          />
        </>
      )}
      {value.kind === 'monthlyOnDay' && (
        <Select
          label="Day of the month"
          options={DAY_OPTIONS}
          value={String(value.day)}
          onChange={(day) => onChange({ ...value, day: Number(day) })}
        />
      )}
      {value.kind === 'monthlyOnWeekday' && (
        <div className="schedule-picker__row">
          <Select
            label="Which week"
            options={WEEK_OPTIONS}
            value={String(value.week)}
            onChange={(week) => onChange({ ...value, week: toWeek(week) })}
          />
          <Select
            label="Day"
            options={WEEKDAY_OPTIONS}
            value={String(value.weekday)}
            onChange={(weekday) => onChange({ ...value, weekday: Number(weekday) })}
          />
        </div>
      )}
      {value.kind === 'everyFewMonths' && (
        <>
          <EveryField
            label="Every how many months"
            every={value.months}
            max={12}
            onChange={(months) => onChange({ ...value, months })}
          />
          <DateField
            label="First date"
            value={value.startDate}
            onChange={(startDate) => startDate && onChange({ ...value, startDate })}
          />
        </>
      )}
      {value.kind === 'once' && (
        <DateField
          label="Date"
          value={value.date}
          onChange={(date) => date && onChange({ ...value, date })}
        />
      )}
      <p className="schedule-picker__summary" aria-live="polite">
        {describeSchedule(value)}
      </p>
    </fieldset>
  );
}
