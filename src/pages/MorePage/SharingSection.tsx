import { useState } from 'react';
import { Button } from '../../components/Button';
import { TextField } from '../../components/TextField';
import { useConnectionStore } from '../../data/stores/connectionStore';
import { shareBudget, spreadsheetUrl } from '../../data/sync/connection';

const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());

export function SharingSection() {
  const spreadsheetId = useConnectionStore((state) => state.spreadsheetId);
  const [email, setEmail] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isSharing, setIsSharing] = useState(false);

  const handleShare = async () => {
    setMessage(null);
    if (!looksLikeEmail(email)) {
      setError('Enter an email like name@gmail.com');
      return;
    }
    setError(null);
    setIsSharing(true);
    try {
      await shareBudget(email.trim());
      setMessage(
        `Shared with ${email.trim()}. They can now open Budget Buddy and choose "Open our shared budget."`,
      );
      setEmail('');
    } catch {
      setError('Sharing didn’t work. Check your connection and try again.');
    } finally {
      setIsSharing(false);
    }
  };

  return (
    <section className="more-page__section" aria-labelledby="sharing-heading">
      <h2 id="sharing-heading">Sharing</h2>
      <TextField
        label="Partner’s Google email"
        type="email"
        value={email}
        onChange={setEmail}
        errorMessage={error ?? undefined}
      />
      <Button variant="secondary" isPending={isSharing} onPress={() => void handleShare()}>
        Share our budget
      </Button>
      {message && <p role="status">{message}</p>}
      {spreadsheetId && (
        <a href={spreadsheetUrl(spreadsheetId)} target="_blank" rel="noreferrer">
          Open the Google Sheet
        </a>
      )}
    </section>
  );
}
