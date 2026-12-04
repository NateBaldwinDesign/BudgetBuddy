import type { Meta, StoryObj } from '@storybook/react-vite';
import { SheetNeedsAttention } from './SheetNeedsAttention';

const meta = {
  title: 'Patterns/SheetNeedsAttention',
  component: SheetNeedsAttention,
  args: {
    sheetUrl: 'https://docs.google.com/spreadsheets/d/example',
    problems: [
      { tab: 'Bills', rowNumber: 4, message: 'Amount: expected a number' },
      {
        tab: 'Categories',
        rowNumber: 12,
        message: 'ID: this row has no ID, so the app cannot use it.',
      },
    ],
  },
} satisfies Meta<typeof SheetNeedsAttention>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithProblems: Story = {};
export const OneProblem: Story = {
  args: { problems: [{ tab: 'Purchases', rowNumber: 7, message: 'Date: invalid date' }] },
};
export const NoProblems: Story = { args: { problems: [] } };
export const ManyRowsGrouped: Story = {
  args: {
    problems: [3, 4, 5, 6, 9].map((rowNumber) => ({
      tab: 'Money Locations',
      rowNumber,
      message: 'ID: this row has no ID, so the app cannot use it.',
    })),
  },
};
