import { describe, expect, it } from 'vitest';
import { describeImportSummary } from './describeImportSummary';

const none = { categories: 0, bills: 0, planned: 0, limits: 0, locations: 0 };

describe('describeImportSummary', () => {
  it('lists what was added', () => {
    expect(describeImportSummary({ ...none, bills: 1, limits: 2, categories: 3 })).toBe(
      'Added 1 bill, 2 everyday spending amounts, and 3 categories.',
    );
  });
  it('handles one or zero kinds', () => {
    expect(describeImportSummary({ ...none, planned: 1 })).toBe('Added 1 planned expense.');
    expect(describeImportSummary(none)).toBe('Nothing was added.');
  });
});
