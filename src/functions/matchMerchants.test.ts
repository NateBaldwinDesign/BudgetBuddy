import { describe, expect, it } from 'vitest';
import { matchMerchants, MERCHANT_MATCH_MIN_LETTERS } from './matchMerchants';

const merchants = ['Walmart', 'Maverik', 'Martin’s Bakery', 'Costco'];

describe('matchMerchants', () => {
  it('waits for 3 letters before suggesting anything', () => {
    expect(MERCHANT_MATCH_MIN_LETTERS).toBe(3);
    expect(matchMerchants(merchants, 'Ma')).toEqual([]);
    expect(matchMerchants(merchants, '  Mav ')).toEqual(['Maverik']);
  });

  it('matches anywhere in the name, ignoring capitals, names that start with it first', () => {
    expect(matchMerchants(merchants, 'mar')).toEqual(['Martin’s Bakery', 'Walmart']);
  });

  it('doesn’t suggest the exact name already typed', () => {
    expect(matchMerchants(merchants, 'costco')).toEqual([]);
  });

  it('shows at most 8', () => {
    const many = Array.from({ length: 12 }, (_, index) => `Shop ${index}`);
    expect(matchMerchants(many, 'shop')).toHaveLength(8);
  });
});
