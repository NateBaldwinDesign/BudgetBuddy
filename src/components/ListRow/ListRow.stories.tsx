import type { Meta, StoryObj } from '@storybook/react-vite';
import { ListRow } from './ListRow';

const meta = {
  title: 'Components/ListRow',
  component: ListRow,
  decorators: [
    (Story) => (
      <ul style={{ padding: 0 }}>
        <Story />
      </ul>
    ),
  ],
  args: { title: 'Internet' },
} satisfies Meta<typeof ListRow>;
export default meta;
type Story = StoryObj<typeof meta>;

export const TitleOnly: Story = {};
export const WithDetails: Story = { args: { subtitle: 'Due Dec 5 · Auto-pay', end: '$89.99' } };
export const Tappable: Story = {
  args: { subtitle: 'Due Dec 5', end: '$89.99', onPress: () => undefined },
};
export const Muted: Story = { args: { subtitle: 'Archived', isMuted: true } };
export const WithTrailing: Story = {
  args: {
    subtitle: 'Due Dec 5',
    end: '$89.99',
    onPress: () => undefined,
    trailing: <button type="button">More</button>,
  },
};
