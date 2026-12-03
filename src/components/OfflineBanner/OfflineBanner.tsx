import { CloudOff } from 'lucide-react';
import './OfflineBanner.css';

export function OfflineBanner({ isOnline }: { isOnline: boolean }) {
  if (isOnline) return null;
  return (
    <div role="status" className="offline-banner">
      <CloudOff aria-hidden="true" size={20} />
      <p>
        <strong>You’re offline.</strong> Changes are saved on this device and will sync when you’re
        back online.
      </p>
    </div>
  );
}
