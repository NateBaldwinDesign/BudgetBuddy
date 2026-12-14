import { describe, expect, it } from 'vitest';
import { listMerchants } from './listMerchants';

const purchase = (merchant: string, date: string, deleted = false) => ({ merchant, date, deleted });

describe('listMerchants', () => {
  it('lists each merchant once, most used first, then A to Z', () => {
    expect(
      listMerchants([
        purchase('Costco', '2026-12-01'),
        purchase('Maverik', '2026-12-02'),
        purchase('Maverik', '2026-12-03'),
        purchase('Amazon', '2026-12-04'),
      ]),
    ).toEqual(['Maverik', 'Amazon', 'Costco']);
  });

  it('treats different capitals as the same merchant, keeping the newest spelling', () => {
    expect(
      listMerchants([purchase('maverik', '2026-12-01'), purchase('Maverik ', '2026-12-05')]),
    ).toEqual(['Maverik']);
  });

  it('skips blank merchants and deleted purchases', () => {
    expect(
      listMerchants([purchase('', '2026-12-01'), purchase('Target', '2026-12-02', true)]),
    ).toEqual([]);
  });
});
