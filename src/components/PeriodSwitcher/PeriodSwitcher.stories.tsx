import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { PeriodSwitcher, type PeriodRange } from './PeriodSwitcher';

const periods: PeriodRange[] = [
  { id: 'a', startDate: '2026-12-04', endDate: '2026-12-17' },
  { id: 'b', startDate: '2026-12-18', endDate: '2026-12-31' },
  { id: 'c', startDate: '2027-01-01', endDate: '2027-01-14' },
];

function Controlled({ start, list }: { start: string; list: PeriodRange[] }) {
  const [value, setValue] = useState(start);
  return <PeriodSwitcher periods={list} value={value} onChange={setValue} currentId="b" />;
}

const meta = {
  title: 'Components/PeriodSwitcher',
  component: Controlled,
  args: { start: 'b', list: periods },
} satisfies Meta<typeof Controlled>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Current: Story = {};
export const First: Story = { args: { start: 'a' } };
export const Last: Story = { args: { start: 'c' } };
export const Empty: Story = { args: { start: '', list: [] } };
