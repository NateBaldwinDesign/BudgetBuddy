import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { FileDropField } from './FileDropField';

const meta = {
  title: 'Components/FileDropField',
  component: FileDropField,
  args: {
    label: 'Drop your old pay-period tabs here',
    description: 'In Google Sheets: File → Download → Comma-separated values (.csv)',
    acceptedFileTypes: ['.csv', 'text/csv'],
    onFiles: fn(),
  },
} satisfies Meta<typeof FileDropField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Idle: Story = {};
export const SingleFile: Story = { args: { allowsMultiple: false, label: 'Drop a file here' } };
export const WithError: Story = { args: { errorMessage: 'That file couldn’t be read' } };
