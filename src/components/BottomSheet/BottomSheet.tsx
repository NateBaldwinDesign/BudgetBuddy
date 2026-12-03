import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { IconButton } from '../IconButton';
import './BottomSheet.css';

export interface BottomSheetProps {
  title: string;
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  children: ReactNode;
  /** Buttons pinned to the bottom (e.g. Save / Cancel). */
  footer?: ReactNode;
}

/** A panel that slides up from the bottom on phones (centered on wide screens). Built on React Aria Modal. */
export function BottomSheet({ title, isOpen, onOpenChange, children, footer }: BottomSheetProps) {
  return (
    <ModalOverlay
      className="bottom-sheet__overlay"
      isOpen={isOpen}
      onOpenChange={onOpenChange}
      isDismissable
    >
      <Modal className="bottom-sheet">
        <Dialog className="bottom-sheet__dialog">
          <header className="bottom-sheet__header">
            <Heading slot="title" className="bottom-sheet__title">
              {title}
            </Heading>
            <IconButton label="Close" icon={X} onPress={() => onOpenChange(false)} />
          </header>
          <div className="bottom-sheet__body">{children}</div>
          {footer && <footer className="bottom-sheet__footer">{footer}</footer>}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
