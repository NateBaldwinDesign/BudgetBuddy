import { useState } from 'react';
import { BottomSheet } from '../../components/BottomSheet';
import { Button } from '../../components/Button';
import { signOutAndForget } from '../../data/sync/connection';
import { useSyncStatusStore } from '../../data/sync/syncStatusStore';

export function SignOutSection() {
  const waitingCount = useSyncStatusStore((state) => state.waitingCount);
  const [isOpen, setIsOpen] = useState(false);

  return (
    <section className="more-page__section" aria-labelledby="account-heading">
      <h2 id="account-heading">Account</h2>
      <Button variant="secondary" onPress={() => setIsOpen(true)}>
        Sign out
      </Button>
      <BottomSheet
        title="Sign out of Budget Buddy?"
        isOpen={isOpen}
        onOpenChange={setIsOpen}
        footer={
          <>
            <Button variant="secondary" onPress={() => setIsOpen(false)}>
              Stay signed in
            </Button>
            <Button variant="danger" onPress={() => void signOutAndForget()}>
              Sign out
            </Button>
          </>
        }
      >
        <p>This removes the budget from this device. Your Google Sheet stays safe.</p>
        {waitingCount > 0 && (
          <p role="alert">
            {waitingCount === 1 ? '1 change hasn’t' : `${waitingCount} changes haven’t`} been saved
            to Google Sheets yet and will be lost.
          </p>
        )}
      </BottomSheet>
    </section>
  );
}
