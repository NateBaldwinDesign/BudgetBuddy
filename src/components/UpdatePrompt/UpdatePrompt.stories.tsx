import type { Meta, StoryObj } from '@storybook/react-vite';
import { UpdatePrompt } from './UpdatePrompt';

const meta = {
  title: 'Components/UpdatePrompt',
  component: UpdatePrompt,
  args: { isUpdateReady: true, onReload: () => undefined, onDismiss: () => undefined },
} satisfies Meta<typeof UpdatePrompt>;
export default meta;
type Story = StoryObj<typeof meta>;

export const UpdateReady: Story = {};
export const NoUpdate: Story = { args: { isUpdateReady: false } };
