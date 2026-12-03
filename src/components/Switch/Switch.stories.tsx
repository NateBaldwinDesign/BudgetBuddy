import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Switch } from './Switch';

function Controlled({ start, isDisabled }: { start: boolean; isDisabled?: boolean }) {
  const [value, setValue] = useState(start);
  return <Switch label="Auto-pay" isSelected={value} onChange={setValue} isDisabled={isDisabled} />;
}

const meta = {
  title: 'Components/Switch',
  component: Controlled,
  args: { start: false },
} satisfies Meta<typeof Controlled>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Off: Story = {};
export const On: Story = { args: { start: true } };
export const Disabled: Story = { args: { start: true, isDisabled: true } };
