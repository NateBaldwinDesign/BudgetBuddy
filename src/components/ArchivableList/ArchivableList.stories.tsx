import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { ArchivableList } from './ArchivableList';

const meta = {
  title: 'Components/ArchivableList',
  component: ArchivableList,
  args: {
    label: 'Categories',
    archivedLabel: 'Archived categories',
    onEdit: fn(),
    onRestore: fn(),
    items: [
      { id: 'gas', name: 'Gas', archived: false },
      { id: 'pets', name: 'Pets', archived: false },
      { id: 'old', name: 'Old stuff', archived: true },
    ],
  },
} satisfies Meta<typeof ArchivableList>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithArchived: Story = {};
export const ActiveOnly: Story = {
  args: { items: [{ id: 'gas', name: 'Gas', archived: false }] },
};
export const WithDetails: Story = {
  args: {
    subtitle: (item) => (item.id === 'gas' ? 'In use' : undefined),
    end: () => '$120.00',
  },
};
