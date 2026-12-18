interface ReconnectAuth {
  needsTap(): boolean;
  reconnect(): Promise<void>;
}

interface ReconnectorOptions {
  auth: ReconnectAuth;
  syncNow: () => void;
  /** Called as soon as Google reconnects, before the sync that follows has finished. */
  onConnected?: () => void;
}

/**
 * Google's window can only open right after a tap, and the token is kept in memory only, so after
 * the app reopens (or near the token's hour limit) we use the next tap to reconnect quietly.
 * If that fails (for example the window was blocked), we stop trying quietly and leave it to the
 * Reconnect button, so taps don't keep opening windows.
 */
export function createReconnector({ auth, syncNow, onConnected }: ReconnectorOptions) {
  let quietAllowed = true;

  async function reconnectThenSync(): Promise<void> {
    try {
      await auth.reconnect();
      quietAllowed = true;
      onConnected?.();
    } catch {
      quietAllowed = false;
    }
    syncNow();
  }

  /** Reconnect / Retry button. Reconnects first whenever a tap is needed, then syncs. */
  async function retry(): Promise<void> {
    if (auth.needsTap()) await reconnectThenSync();
    else syncNow();
  }

  /** Any tap in the app. Must be called directly from the tap so Google's window is allowed. */
  async function onTap(): Promise<void> {
    if (!quietAllowed || !auth.needsTap()) return;
    await reconnectThenSync();
  }

  return { retry, onTap };
}
