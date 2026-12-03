import { UNSTABLE_ToastQueue as ToastQueue } from 'react-aria-components';

export interface ToastContent {
  message: string;
  /** Optional button, e.g. "Undo". */
  actionLabel?: string;
  onAction?: () => void;
}

/** The app's one queue of short notices. Call toastQueue.add({ message }) from anywhere. */
export const toastQueue = new ToastQueue<ToastContent>({ maxVisibleToasts: 3 });
