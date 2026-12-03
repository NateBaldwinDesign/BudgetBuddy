import { Plus } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../components/Button';
import type { PlainDate } from '../../functions/plainDate';
import { PurchaseSheet } from './PurchaseSheet';

/** The floating "Purchase" button that opens the log-a-purchase sheet from any page. */
export function AddPurchaseButton({ today }: { today: PlainDate }) {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button variant="floating" onPress={() => setIsOpen(true)}>
        <Plus aria-hidden size={20} /> Purchase
      </Button>
      <PurchaseSheet
        isOpen={isOpen}
        purchase={null}
        today={today}
        onClose={() => setIsOpen(false)}
      />
    </>
  );
}
