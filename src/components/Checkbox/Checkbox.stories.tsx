import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Checkbox } from './Checkbox';

function Controlled({
  start,
  description,
  isDisabled,
}: {
  start: boolean;
  description?: string;
  isDisabled?: boolean;
}) {
  const [value, setValue] = useState(start);
  return (
    <Checkbox
      label="Internet"
      description={description}
      isSelected={value}
      onChange={setValue}
      isDisabled={isDisabled}
    />
  );
}

const meta = {
  title: 'Components/Checkbox',
  component: Controlled,
  args: { start: false },
} satisfies Meta<typeof Controlled>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Unchecked: Story = {};
export const Checked: Story = { args: { start: true } };
export const WithDescription: Story = {
  args: { start: true, description: 'Internet · Monthly on the 23rd · $80.00' },
};
export const Disabled: Story = { args: { start: true, isDisabled: true } };
