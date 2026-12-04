/** Same clean-up the build uses (vite.config.ts), so hashes match. */
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** A one-way SHA-256 code for an email, so the public site never contains the address itself. */
export async function hashEmail(email: string): Promise<string> {
  const bytes = new TextEncoder().encode(normalizeEmail(email));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

/** Whether this Google account may use the budget. An empty list allows anyone (local development). */
export async function isAllowedEmail(
  email: string,
  allowedHashes: readonly string[],
): Promise<boolean> {
  if (allowedHashes.length === 0) return true;
  return allowedHashes.includes(await hashEmail(email));
}
