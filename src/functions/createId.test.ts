import { describe, expect, it } from 'vitest';
import { createId, createOccurrenceId } from './createId';

describe('createId', () => {
  it('makes short, unique, sheet-friendly ids', () => {
    const ids = new Set(Array.from({ length: 500 }, () => createId()));
    expect(ids.size).toBe(500);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]{12}$/);
  });

  it('makes predictable occurrence ids from item id and original due date', () => {
    expect(createOccurrenceId('abc123', '2026-12-05')).toBe('abc123_2026-12-05');
  });
});
