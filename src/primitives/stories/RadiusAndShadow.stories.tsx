import type { Meta, StoryObj } from '@storybook/react-vite';
import './PrimitiveStories.css';

const meta = { title: 'Primitives/Radius & Shadow' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Radius: Story = {
  render: () => (
    <div className="token-row">
      {['sm', 'md', 'lg', 'full'].map((size) => (
        <div key={size} className="token-box" style={{ borderRadius: `var(--radius-${size})` }}>
          --radius-{size}
        </div>
      ))}
    </div>
  ),
};

export const Shadow: Story = {
  render: () => (
    <div className="token-row">
      {['raised', 'floating'].map((level) => (
        <div
          key={level}
          className="token-box"
          style={{ boxShadow: `var(--shadow-${level})`, borderRadius: 'var(--radius-lg)' }}
        >
          --shadow-{level}
        </div>
      ))}
    </div>
  ),
};
