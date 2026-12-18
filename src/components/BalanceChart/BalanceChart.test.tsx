import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BalanceChart } from './BalanceChart';

const series = [
  {
    id: 'yours',
    name: 'Your payment',
    points: [
      { date: '2027-01-01', balanceCents: 100_000 },
      { date: '2027-07-01', balanceCents: 0 },
    ],
  },
  {
    id: 'six',
    name: 'Paid off in 6 months',
    points: [
      { date: '2027-01-01', balanceCents: 100_000 },
      { date: '2027-04-01', balanceCents: 0 },
    ],
  },
] as const;

describe('BalanceChart', () => {
  it('is a labeled picture with a line per plan and a legend naming each one', () => {
    const { container } = render(
      <BalanceChart label="Balance over time" series={series} endDate="2027-07-01" />,
    );
    expect(screen.getByRole('img', { name: 'Balance over time' })).toBeInTheDocument();
    expect(container.querySelectorAll('polyline')).toHaveLength(2);
    expect(screen.getByRole('list', { name: 'Lines' })).toHaveTextContent(
      'Your paymentPaid off in 6 months',
    );
  });

  it('labels the start, end, and highest balance', () => {
    render(<BalanceChart label="Balance over time" series={series} endDate="2027-07-01" />);
    expect(screen.getByText('Jan 2027')).toBeInTheDocument();
    expect(screen.getByText('Jul 2027')).toBeInTheDocument();
    expect(screen.getByText('$1,000.00')).toBeInTheDocument();
  });

  it('draws no goal line unless a goal is given', () => {
    const { container } = render(
      <BalanceChart label="Balance over time" series={series} endDate="2027-07-01" />,
    );
    expect(container.querySelector('.balance-chart__goal')).toBeNull();
    expect(screen.queryByText(/^Goal/)).not.toBeInTheDocument();
  });

  it('draws a labeled goal line, scaling the chart to reach it', () => {
    const { container } = render(
      <BalanceChart
        label="Savings over time"
        series={series}
        endDate="2027-07-01"
        goalCents={200_000}
      />,
    );
    expect(container.querySelector('line.balance-chart__goal')).toHaveAttribute('y1', '0');
    expect(screen.getByRole('list', { name: 'Lines' })).toHaveTextContent('Goal $2,000.00');
    expect(screen.getByText('$2,000.00', { selector: '.balance-chart__max' })).toBeInTheDocument();
  });
});
