// @vitest-environment node
/// <reference types="node" />
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const primitivesFolder = import.meta.dirname;
const readPrimitive = (fileName: string) =>
  readFileSync(resolve(primitivesFolder, fileName), 'utf8');

const listDefinedVariables = (css: string) =>
  new Set([...css.matchAll(/(--[a-z0-9-]+)\s*:/g)].map((match) => match[1]));
const listUsedVariables = (css: string) =>
  new Set([...css.matchAll(/var\((--[a-z0-9-]+)/g)].map((match) => match[1]));

const REQUIRED_TOKENS = [
  '--color-background',
  '--color-surface',
  '--color-surface-floating',
  '--color-text',
  '--color-text-muted',
  '--color-border',
  '--color-border-control',
  '--color-fill-subtle',
  '--color-accent-fill',
  '--color-accent-fill-hover',
  '--color-accent-fill-active',
  '--color-on-accent',
  '--color-accent-text',
  '--color-accent-subtle',
  '--color-secondary-fill',
  '--color-on-secondary',
  '--color-secondary-text',
  '--color-secondary-subtle',
  '--color-focus',
  '--color-info-text',
  '--color-info-subtle',
  '--color-warning-text',
  '--color-warning-subtle',
  '--color-danger-text',
  '--color-danger-subtle',
  '--color-success-text',
  '--color-success-subtle',
  '--font-heading',
  '--font-body',
  '--text-xs',
  '--text-sm',
  '--text-base',
  '--text-lg',
  '--text-xl',
  '--text-2xl',
  '--text-3xl',
  '--text-4xl',
  '--space-4',
  '--space-8',
  '--space-12',
  '--space-16',
  '--space-24',
  '--space-32',
  '--space-48',
  '--space-64',
  '--radius-sm',
  '--radius-md',
  '--radius-lg',
  '--radius-full',
  '--shadow-raised',
  '--shadow-floating',
  '--duration-fast',
  '--duration-normal',
  '--easing-standard',
  '--tap-target',
];

describe('design tokens', () => {
  const generated = readPrimitive('colors.css');
  const handWritten = ['theme.css', 'typography.css', 'spacing.css'].map(readPrimitive).join('\n');
  const allDefined = listDefinedVariables(`${generated}\n${handWritten}`);

  it.each(REQUIRED_TOKENS)('defines %s', (token) => {
    expect(allDefined.has(token)).toBe(true);
  });

  it('only references variables that exist', () => {
    const missing = [...listUsedVariables(handWritten)].filter((name) => !allDefined.has(name));
    expect(missing).toEqual([]);
  });

  it('defines every generated color in each of the six color schemes', () => {
    const lightBlock = /:root, \[data-theme="light"\] \{([\s\S]*?)\n\}/.exec(generated)?.[1] ?? '';
    const lightColors = listDefinedVariables(lightBlock);
    const schemes = [
      'dark',
      'light-high-contrast',
      'dark-high-contrast',
      'light-low-contrast',
      'dark-low-contrast',
    ];
    for (const scheme of schemes) {
      const block =
        new RegExp(`\\[data-theme="${scheme}"\\][^{]*\\{([\\s\\S]*?)\\n\\}`).exec(generated)?.[1] ??
        '';
      expect(listDefinedVariables(block), scheme).toEqual(lightColors);
    }
  });

  it('keeps raw color values out of hand-written token files', () => {
    expect(handWritten).not.toMatch(/#[0-9a-f]{3,8}\b|rgb\(|hsl\(|oklch\(/i);
  });
});

describe('color pairs used by components', () => {
  // Low-contrast schemes are an opt-in personal choice and may go below WCAG on purpose.
  it('pass Chromagentic contrast checks in every regular and high-contrast scheme', () => {
    let output: string;
    try {
      output = execFileSync(
        'npx',
        ['chromagentic', 'check-pairs', 'colorPairs.json', '--source', 'colors.css', '--json'],
        { cwd: primitivesFolder, encoding: 'utf8' },
      );
    } catch (error) {
      output = (error as { stdout: string }).stdout;
    }
    const result = JSON.parse(output) as { warnings: { message: string }[] };
    const failures = result.warnings
      .map((warning) => warning.message)
      .filter((message) => !message.includes('low-contrast'));
    expect(failures).toEqual([]);
  }, 30_000);
});
