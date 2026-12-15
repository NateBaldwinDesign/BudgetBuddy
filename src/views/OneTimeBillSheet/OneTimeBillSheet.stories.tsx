import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { useCategoriesStore } from '../../data/stores/entityStores';
import { OneTimeBillSheet } from './OneTimeBillSheet';

const meta = { updatedAt: '2026-12-01T00:00:00.000Z', updatedBy: 'story', deleted: false };

const storyMeta = {
  title: 'Views/OneTimeBillSheet',
  component: OneTimeBillSheet,
  args: { isOpen: true, defaultDueDate: '2026-12-20', onClose: fn() },
  beforeEach: () => {
    useCategoriesStore.setState({
      status: 'ready',
      byId: { home: { ...meta, id: 'home', name: 'Home', archived: false } },
    } as never);
  },
} satisfies Meta<typeof OneTimeBillSheet>;
export default storyMeta;
type Story = StoryObj<typeof storyMeta>;

export const Open: Story = {};
