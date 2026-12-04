import type { Meta, StoryObj } from '@storybook/react-vite';
import type { Category } from '../../data/schemas';
import { CategoryManager } from './CategoryManager';

const category = (id: string, name: string, archived = false): Category => ({
  id,
  name,
  archived,
  flexible: false,
  deleted: false,
  updatedAt: '2026-12-01T00:00:00.000Z',
  updatedBy: 'nate@example.com',
});

const meta = {
  title: 'Patterns/CategoryManager',
  component: CategoryManager,
  args: {
    categories: [
      category('gas', 'Gas'),
      category('groceries', 'Groceries'),
      category('internet', 'Internet'),
    ],
    usedCategoryIds: new Set(['gas']),
    onAdd: () => undefined,
    onRename: () => undefined,
    onSetArchived: () => undefined,
    onRemove: () => undefined,
  },
} satisfies Meta<typeof CategoryManager>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
export const WithArchived: Story = {
  args: { categories: [category('gas', 'Gas'), category('old', 'Old stuff', true)] },
};
export const WithUsualAmounts: Story = {
  args: {
    usualAmounts: new Map([
      ['gas', 12000],
      ['groceries', 40000],
    ]),
    onSetUsualAmount: () => undefined,
  },
};
export const WithFlexible: Story = {
  args: {
    categories: [
      category('gas', 'Gas'),
      category('groceries', 'Groceries'),
      { ...category('fun', 'Fun'), flexible: true },
    ],
    usualAmounts: new Map([
      ['gas', 12000],
      ['fun', 20000],
    ]),
    onSetUsualAmount: () => undefined,
    onSetFlexible: () => undefined,
  },
};
