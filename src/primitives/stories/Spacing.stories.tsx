import type { Meta, StoryObj } from '@storybook/react-vite';
import './PrimitiveStories.css';

const meta = { title: 'Primitives/Spacing' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const STEPS = [4, 8, 12, 16, 24, 32, 48, 64] as const;

export const Scale: Story = {
  render: () => (
    <div className="token-section">
      {STEPS.map((step) => (
        <div key={step} className="token-row">
          <code className="token-swatch__name">--space-{step}</code>
          <div className="token-bar" style={{ inlineSize: `var(--space-${step})` }} />
        </div>
      ))}
      <p>
        Use <code>--space-region</code> (32–64px) between major regions.
      </p>
    </div>
  ),
};
