const CURRENT_USER_KEY = 'budget-buddy.user-email';

/** The signed-in person's email, recorded as "updated by" on changes. Not a secret. */
export function getCurrentUserEmail(): string {
  return localStorage.getItem(CURRENT_USER_KEY) ?? '';
}

export function setCurrentUserEmail(email: string | null): void {
  if (email) localStorage.setItem(CURRENT_USER_KEY, email);
  else localStorage.removeItem(CURRENT_USER_KEY);
}
