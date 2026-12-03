import type { Meta, StoryObj } from '@storybook/react-vite';
import './PrimitiveStories.css';

const meta = { title: 'Primitives/Motion' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

export const Durations: Story = {
  render: () => (
    <div className="token-section">
      <p>
        Focus the button to move the square. Motion turns off when the device asks for reduced
        motion.
      </p>
      <div className="token-motion-track token-row">
        <button type="button">Move</button>
        <div className="token-motion" />
      </div>
      <ul>
        <li>
          <code>--duration-fast</code> 120ms: small state changes
        </li>
        <li>
          <code>--duration-normal</code> 220ms: sheets, panels
        </li>
        <li>
          <code>--duration-slow</code> 360ms: large moves
        </li>
      </ul>
    </div>
  ),
};
