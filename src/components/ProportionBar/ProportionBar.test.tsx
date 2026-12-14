import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProportionBar } from './ProportionBar';

const legendItems = () =>
  within(screen.getByRole('list', { name: 'How the money is planned' }))
    .getAllByRole('listitem')
    .map((item) => item.textContent);

describe('ProportionBar', () => {
  it('lists each part with its amount and share, plus what is left', () => {
    render(
      <ProportionBar
        label="How the money is planned"
        totalCents={100000}
        segments={[
          { id: 'kids', label: 'Kids’ shopping', cents: 30000 },
          { id: 'parents', label: 'Parents to kids', cents: 50000 },
        ]}
      />,
    );
    expect(legendItems()).toEqual([
      'Kids’ shopping$300.0030%',
      'Parents to kids$500.0050%',
      'Left to plan$200.0020%',
    ]);
  });

  it('says how much is over instead of what is left', () => {
    render(
      <ProportionBar
        label="How the money is planned"
        totalCents={30000}
        segments={[{ id: 'kids', label: 'Kids’ shopping', cents: 40000 }]}
      />,
    );
    expect(legendItems()).toEqual(['Kids’ shopping$400.00133.3%', 'Over by$100.00']);
  });

  it('leaves out shares when there is no money in yet', () => {
    render(
      <ProportionBar
        label="How the money is planned"
        totalCents={0}
        segments={[{ id: 'kids', label: 'Kids’ shopping', cents: 0 }]}
      />,
    );
    expect(legendItems()).toEqual(['Kids’ shopping$0.00']);
  });
});
