import { describe, expect, it } from 'vitest';
import { fillToTotal, makeGroupEven, rescaleGroup } from './planMiniBudgetLines';

const lines = [
  { id: 'a', groupId: 'kids', plannedCents: 2000 },
  { id: 'b', groupId: 'kids', plannedCents: 6000 },
  { id: 'c', groupId: 'parents', plannedCents: 5000 },
];

describe('rescaleGroup', () => {
  it('keeps the group’s lines in their current proportions', () => {
    expect(rescaleGroup(lines, 'kids', 4000)).toEqual(
      new Map([
        ['a', 1000],
        ['b', 3000],
      ]),
    );
  });

  it('splits evenly when every line is zero', () => {
    const zeros = lines.map((line) => ({ ...line, plannedCents: 0 }));
    expect(rescaleGroup(zeros, 'kids', 1001)).toEqual(
      new Map([
        ['a', 501],
        ['b', 500],
      ]),
    );
  });
});

describe('makeGroupEven', () => {
  it('evens out a group and keeps its total', () => {
    expect(makeGroupEven(lines, 'kids')).toEqual(
      new Map([
        ['a', 4000],
        ['b', 4000],
      ]),
    );
  });
});

describe('fillToTotal', () => {
  it('scales every line so the plan uses the whole total', () => {
    expect(fillToTotal(lines, 26000)).toEqual(
      new Map([
        ['a', 4000],
        ['b', 12000],
        ['c', 10000],
      ]),
    );
  });

  it('does nothing when there are no lines', () => {
    expect(fillToTotal([], 5000)).toEqual(new Map());
  });
});
