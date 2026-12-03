import { Sparkles } from 'lucide-react';
import { Button } from '../Button';
import './UpdatePrompt.css';

export interface UpdatePromptProps {
  isUpdateReady: boolean;
  onReload: () => void;
  onDismiss: () => void;
}

export function UpdatePrompt({ isUpdateReady, onReload, onDismiss }: UpdatePromptProps) {
  if (!isUpdateReady) return null;
  return (
    <div className="update-prompt">
      <p role="status" className="update-prompt__message">
        <Sparkles aria-hidden="true" size={20} />
        Update available. Reload to get the latest version.
      </p>
      <div className="update-prompt__actions">
        <Button variant="quiet" onPress={onDismiss}>
          Later
        </Button>
        <Button variant="primary" onPress={onReload}>
          Reload
        </Button>
      </div>
    </div>
  );
}
