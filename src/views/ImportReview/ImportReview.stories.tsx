import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { SAMPLE_CATEGORIES, SAMPLE_REVIEW } from './fixtures';
import { ImportReview } from './ImportReview';

const meta = {
  title: 'Views/ImportReview',
  component: ImportReview,
  args: { review: SAMPLE_REVIEW, categories: SAMPLE_CATEGORIES, onImport: fn() },
} satisfies Meta<typeof ImportReview>;
export default meta;
type Story = StoryObj<typeof meta>;

export const UnknownCategories: Story = {};
export const Clean: Story = {
  args: {
    review: {
      ...SAMPLE_REVIEW,
      bills: SAMPLE_REVIEW.bills.slice(0, 1),
      unknownCategoryNames: [],
      categoryMatches: { Internet: 'c-internet', Groceries: 'c-groceries', Misc: 'c-misc' },
    },
  },
};
export const Importing: Story = { args: { isPending: true } };
