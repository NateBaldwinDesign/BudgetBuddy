import type { Meta, StoryObj } from '@storybook/react-vite';
import './PrimitiveStories.css';

const meta = { title: 'Primitives/Typography' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const SIZES = ['4xl', '3xl', '2xl', 'xl', 'lg', 'base', 'sm', 'xs'] as const;

export const Scale: Story = {
  render: () => (
    <div className="token-section">
      {SIZES.map((size) => (
        <div key={size} className="token-row">
          <code className="token-swatch__name">--text-{size}</code>
          <span style={{ fontSize: `var(--text-${size})` }}>Budget Buddy</span>
        </div>
      ))}
    </div>
  ),
};

export const HeadingsAndBody: Story = {
  render: () => (
    <div className="token-section" style={{ maxInlineSize: 'var(--reading-max-width)' }}>
      <h1>This paycheck</h1>
      <h2>Bills due</h2>
      <h3>Groceries</h3>
      <p>
        You have <span className="money">$1,284.50</span> left after bills. Groceries are at 62% of
        this paycheck’s limit.
      </p>
    </div>
  ),
};

export const MoneyNumbers: Story = {
  render: () => (
    <div className="token-section">
      {['$1,111.11', '$88.00', '$12,409.75'].map((amount) => (
        <span key={amount} className="money" style={{ fontSize: 'var(--text-xl)' }}>
          {amount}
        </span>
      ))}
    </div>
  ),
};
