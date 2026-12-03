import { X } from 'lucide-react';
import {
  Button as AriaButton,
  Text,
  UNSTABLE_Toast as AriaToast,
  UNSTABLE_ToastContent as AriaToastContent,
  UNSTABLE_ToastRegion as AriaToastRegion,
  type UNSTABLE_ToastQueue,
} from 'react-aria-components';
import { Button } from '../Button';
import { toastQueue as appToastQueue, type ToastContent } from './toastQueue';
import './Toast.css';

export interface ToastRegionProps {
  /** Defaults to the app's shared queue. */
  queue?: UNSTABLE_ToastQueue<ToastContent>;
}

/** Shows short notices (with an optional action like "Undo") above the bottom navigation. */
export function ToastRegion({ queue = appToastQueue }: ToastRegionProps) {
  return (
    <AriaToastRegion queue={queue} className="toast-region">
      {({ toast }) => (
        <AriaToast toast={toast} className="toast">
          <AriaToastContent className="toast__content">
            <Text slot="title" className="toast__message">
              {toast.content.message}
            </Text>
          </AriaToastContent>
          {toast.content.actionLabel && (
            <Button
              variant="quiet"
              onPress={() => {
                toast.content.onAction?.();
                queue.close(toast.key);
              }}
            >
              {toast.content.actionLabel}
            </Button>
          )}
          <AriaButton slot="close" className="toast__close" aria-label="Dismiss">
            <X aria-hidden="true" size={20} />
          </AriaButton>
        </AriaToast>
      )}
    </AriaToastRegion>
  );
}
