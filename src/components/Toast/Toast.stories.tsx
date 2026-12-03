import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState } from 'react';
import { UNSTABLE_ToastQueue as ToastQueue } from 'react-aria-components';
import { ToastRegion } from './Toast';
import type { ToastContent } from './toastQueue';

function Demo({ toasts }: { toasts: ToastContent[] }) {
  const [queue] = useState(() => new ToastQueue<ToastContent>());
  useEffect(() => {
    const keys = toasts.map((toast) => queue.add(toast));
    return () => keys.forEach((key) => queue.close(key));
  }, [queue, toasts]);
  return <ToastRegion queue={queue} />;
}

const meta = {
  title: 'Components/Toast',
  component: Demo,
  args: { toasts: [{ message: 'Saved' }] },
} satisfies Meta<typeof Demo>;
export default meta;
type Story = StoryObj<typeof meta>;

export const MessageOnly: Story = {};
export const WithUndo: Story = {
  args: {
    toasts: [{ message: 'Internet was paid by auto-pay', actionLabel: 'Undo', onAction: () => {} }],
  },
};
export const Several: Story = {
  args: {
    toasts: [
      { message: '3 bills were paid by auto-pay', actionLabel: 'Undo', onAction: () => {} },
      { message: 'Saved' },
    ],
  },
};
