import { describe, expect, it, vi } from 'vitest';
import type { BillOccurrence } from '../data/schemas';
import { describeAutoPay } from './describeAutoPay';

const paid = (id: string, name: string) => ({ id, name }) as BillOccurrence;

describe('describeAutoPay', () => {
  it('says nothing when no bills were paid', () => {
    expect(describeAutoPay([], vi.fn())).toBeNull();
  });

  it('names a single bill', () => {
    expect(describeAutoPay([paid('a', 'Internet')], vi.fn())?.message).toBe(
      'Internet was paid by auto-pay',
    );
  });

  it('counts several bills and undoes them all', () => {
    const undo = vi.fn();
    const notice = describeAutoPay([paid('a', 'Internet'), paid('b', 'Trash')], undo);
    expect(notice?.message).toBe('2 bills were paid by auto-pay');
    expect(notice?.actionLabel).toBe('Undo');
    notice?.onAction?.();
    expect(undo.mock.calls).toEqual([['a'], ['b']]);
  });
});
