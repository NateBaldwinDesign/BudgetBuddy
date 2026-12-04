import type { Meta, StoryObj } from '@storybook/react-vite';
import { PeriodTotalsBars } from './PeriodTotalsBars';

const meta = {
  title: 'Components/PeriodTotalsBars',
  component: PeriodTotalsBars,
  args: {
    label: 'Bills per paycheck',
    totals: [
      { periodId: 'a', startDate: '2026-12-04', beforeCents: 7500, afterCents: 82500 },
      { periodId: 'b', startDate: '2026-12-18', beforeCents: 0, afterCents: 75000 },
      { periodId: 'c', startDate: '2027-01-01', beforeCents: 157500, afterCents: 7500 },
      { periodId: 'd', startDate: '2027-01-15', beforeCents: 42000, afterCents: 42000 },
    ],
  },
} satisfies Meta<typeof PeriodTotalsBars>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Uneven: Story = {};
export const Even: Story = {
  args: {
    totals: [
      { periodId: 'a', startDate: '2026-12-04', beforeCents: 80000, afterCents: 80000 },
      { periodId: 'b', startDate: '2026-12-18', beforeCents: 78000, afterCents: 78000 },
      { periodId: 'c', startDate: '2027-01-01', beforeCents: 81000, afterCents: 81000 },
    ],
  },
};
