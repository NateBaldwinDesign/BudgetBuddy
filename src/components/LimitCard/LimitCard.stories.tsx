import type { Meta, StoryObj } from '@storybook/react-vite';
import { LimitCard } from './LimitCard';

const summary = {
  allowanceId: 'food',
  allowanceName: 'Groceries',
  limitCents: 40000,
  usedCents: 12000,
};

const meta = {
  title: 'Components/LimitCard',
  component: LimitCard,
  args: { summary, status: 'ok' },
  decorators: [
    (Story) => (
      <ul style={{ listStyle: 'none', padding: 0 }}>
        <Story />
      </ul>
    ),
  ],
} satisfies Meta<typeof LimitCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const OnTrack: Story = {};
export const HeadsUp: Story = {
  args: { summary: { ...summary, usedCents: 31000 }, status: 'info' },
};
export const GettingClose: Story = {
  args: { summary: { ...summary, usedCents: 37000 }, status: 'caution' },
};
export const AtLimit: Story = {
  args: { summary: { ...summary, usedCents: 39500 }, status: 'danger' },
};
export const Over: Story = {
  args: { summary: { ...summary, usedCents: 45000 }, status: 'danger' },
};
export const ZeroAllowance: Story = {
  args: { summary: { ...summary, limitCents: 0, usedCents: 16300 }, status: 'danger' },
};
export const NoLimit: Story = { args: { summary: { ...summary, limitCents: null } } };
export const Monthly: Story = { args: { summary: { ...summary, monthLabel: 'December' } } };
export const SecondPaycheck: Story = {
  args: { summary: { ...summary, monthLabel: 'Dec 19 – Jan 15', isDateRange: true } },
};
export const Tappable: Story = { args: { onPress: () => undefined } };
export const MiniBudget: Story = {
  args: {
    summary: { ...summary, allowanceName: 'Christmas', limitCents: 100000, usedCents: 42000 },
    note: 'Mini budget · $900.00 planned',
    pressLabel: 'Open Christmas',
    onPress: () => {},
  },
};
