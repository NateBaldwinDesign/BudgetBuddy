import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { Schedule } from '../../data/schemas';
import { SchedulePicker } from './SchedulePicker';

function Controlled({ start }: { start: Schedule }) {
  const [value, setValue] = useState(start);
  return <SchedulePicker value={value} onChange={setValue} fallbackDate="2026-12-04" />;
}

const meta = {
  title: 'Patterns/SchedulePicker',
  component: Controlled,
  args: { start: { kind: 'interval', every: 2, unit: 'week', startDate: '2026-12-04' } },
} satisfies Meta<typeof Controlled>;
export default meta;
type Story = StoryObj<typeof meta>;

export const EveryFewWeeks: Story = {};
export const EveryFewDays: Story = {
  args: { start: { kind: 'interval', every: 30, unit: 'day', startDate: '2026-12-04' } },
};
export const MonthlyOnDate: Story = { args: { start: { kind: 'monthlyOnDay', day: 5 } } };
export const MonthlyOnWeekday: Story = {
  args: { start: { kind: 'monthlyOnWeekday', weekday: 5, week: 1 } },
};
export const EveryFewMonths: Story = {
  args: { start: { kind: 'everyFewMonths', months: 2, startDate: '2027-01-15' } },
};
export const Quarterly: Story = {
  args: { start: { kind: 'everyFewMonths', months: 3, startDate: '2027-01-15' } },
};
export const TwiceAYear: Story = {
  args: { start: { kind: 'everyFewMonths', months: 6, startDate: '2027-01-15' } },
};
export const Yearly: Story = {
  args: { start: { kind: 'everyFewMonths', months: 12, startDate: '2027-11-26' } },
};
export const OneTime: Story = { args: { start: { kind: 'once', date: '2027-03-01' } } };
