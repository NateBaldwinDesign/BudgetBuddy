import { describe, expect, it } from 'vitest';
import { hashEmail, isAllowedEmail } from './isAllowedEmail';

describe('isAllowedEmail', () => {
  it('allows only emails on the list, ignoring capitals and spaces', async () => {
    const allowed = [await hashEmail('nate@example.com')];
    await expect(isAllowedEmail(' Nate@Example.com ', allowed)).resolves.toBe(true);
    await expect(isAllowedEmail('someone@example.com', allowed)).resolves.toBe(false);
  });

  it('allows anyone when no list is set (local development)', async () => {
    await expect(isAllowedEmail('someone@example.com', [])).resolves.toBe(true);
  });

  it('never keeps the email itself, only a scrambled code', async () => {
    const hash = await hashEmail('nate@example.com');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain('nate');
  });
});
