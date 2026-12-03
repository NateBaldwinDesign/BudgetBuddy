import type { Meta, StoryObj } from '@storybook/react-vite';
import './PrimitiveStories.css';

const meta = { title: 'Primitives/Colors' } satisfies Meta;
export default meta;
type Story = StoryObj<typeof meta>;

const SURFACE_AND_TEXT = [
  ['--color-background', 'Page background'],
  ['--color-surface', 'Cards and panels'],
  ['--color-surface-floating', 'Sheets and menus'],
  ['--color-fill-subtle', 'Subtle fill'],
  ['--color-border', 'Dividers (decorative)'],
  ['--color-border-control', 'Input and control outlines'],
  ['--color-text', 'Body text'],
  ['--color-text-muted', 'Secondary text'],
  ['--color-focus', 'Focus ring'],
] as const;

const BRAND = [
  ['--color-accent-fill', 'Forest: primary buttons'],
  ['--color-accent-fill-hover', 'Forest: hover'],
  ['--color-accent-fill-active', 'Forest: pressed'],
  ['--color-accent-text', 'Forest: text and links'],
  ['--color-accent-subtle', 'Forest: tint'],
  ['--color-secondary-fill', 'Plum: secondary fill'],
  ['--color-secondary-text', 'Plum: text'],
  ['--color-secondary-subtle', 'Plum: tint'],
] as const;

const STATUS = [
  ['info', 'Heads up (75% of a limit)'],
  ['warning', 'Getting close (90%)'],
  ['danger', 'At or over (98%+)'],
  ['success', 'Paid / on track'],
] as const;

function Swatch({ token, label }: { token: string; label: string }) {
  return (
    <div className="token-swatch">
      <div className="token-swatch__chip" style={{ background: `var(${token})` }} />
      <span>{label}</span>
      <code className="token-swatch__name">{token}</code>
    </div>
  );
}

export const SurfacesAndText: Story = {
  render: () => (
    <div className="token-grid">
      {SURFACE_AND_TEXT.map(([token, label]) => (
        <Swatch key={token} token={token} label={label} />
      ))}
    </div>
  ),
};

export const Brand: Story = {
  render: () => (
    <div className="token-section">
      <div className="token-grid">
        {BRAND.map(([token, label]) => (
          <Swatch key={token} token={token} label={label} />
        ))}
      </div>
      <div className="token-row">
        <span
          className="token-sample"
          style={{ background: 'var(--color-accent-fill)', color: 'var(--color-on-accent)' }}
        >
          Text on forest
        </span>
        <span
          className="token-sample"
          style={{ background: 'var(--color-secondary-fill)', color: 'var(--color-on-secondary)' }}
        >
          Text on plum
        </span>
      </div>
    </div>
  ),
};

export const Status: Story = {
  render: () => (
    <div className="token-grid">
      {STATUS.map(([name, label]) => (
        <div
          key={name}
          className="token-sample"
          style={{ background: `var(--color-${name}-subtle)`, color: `var(--color-${name}-text)` }}
        >
          <strong>{name}</strong>
          <span>{label}</span>
        </div>
      ))}
    </div>
  ),
};
