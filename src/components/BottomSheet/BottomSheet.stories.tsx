import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '../Button';
import { TextField } from '../TextField';
import { BottomSheet } from './BottomSheet';

function Demo({ withFooter }: { withFooter: boolean }) {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <>
      <Button onPress={() => setIsOpen(true)}>Open</Button>
      <BottomSheet
        title="Rename category"
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        footer={
          withFooter ? (
            <>
              <Button onPress={() => setIsOpen(false)}>Cancel</Button>
              <Button variant="primary" onPress={() => setIsOpen(false)}>
                Save
              </Button>
            </>
          ) : undefined
        }
      >
        <TextField label="Name" defaultValue="Gas" />
      </BottomSheet>
    </>
  );
}

const meta = {
  title: 'Components/BottomSheet',
  component: Demo,
  args: { withFooter: true },
} satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const WithFooter: Story = {};
export const WithoutFooter: Story = { args: { withFooter: false } };
