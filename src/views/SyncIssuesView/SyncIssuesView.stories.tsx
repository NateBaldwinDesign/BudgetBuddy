import type { Meta, StoryObj } from '@storybook/react-vite';
import { SyncIssuesView } from './SyncIssuesView';

const meta = {
  title: 'Views/SyncIssuesView',
  component: SyncIssuesView,
  args: {
    onResolve: () => undefined,
    sheetUrl: 'https://docs.google.com/spreadsheets/d/example',
    conflicts: [
      {
        id: 'bills_b1_amountCents',
        entity: 'bills',
        entityId: 'b1',
        itemName: 'Netflix',
        field: 'amountCents',
        ourValue: 1549,
        theirValue: 1799,
        theirUpdatedBy: 'sarah@example.com',
        detectedAt: '2026-12-04T10:00:00.000Z',
      },
    ],
    needsAttention: [{ tab: 'Purchases', rowNumber: 7, message: 'Date: invalid date' }],
  },
} satisfies Meta<typeof SyncIssuesView>;
export default meta;
type Story = StoryObj<typeof meta>;

export const ChoicesAndProblems: Story = {};
export const OnlyChoices: Story = { args: { needsAttention: [] } };
export const OnlyProblems: Story = { args: { conflicts: [] } };
export const AllClear: Story = { args: { conflicts: [], needsAttention: [] } };
