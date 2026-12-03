import type { Decorator, Preview } from '@storybook/react-vite';
import '../src/primitives/index.css';

const withThemeAndContrast: Decorator = (Story, context) => {
  const theme = context.globals.theme as string;
  const contrast = context.globals.contrast as string;

  const root = document.documentElement;
  if (theme === 'system') root.removeAttribute('data-theme');
  else root.setAttribute('data-theme', theme);
  if (contrast === 'system') root.removeAttribute('data-contrast');
  else root.setAttribute('data-contrast', contrast);

  return <Story />;
};

const preview: Preview = {
  decorators: [withThemeAndContrast],
  globalTypes: {
    theme: {
      description: 'Light or dark colors',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'system', title: 'Follow device' },
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
    contrast: {
      description: 'Regular, high, or low contrast',
      toolbar: {
        title: 'Contrast',
        icon: 'contrast',
        items: [
          { value: 'system', title: 'Follow device' },
          { value: 'normal', title: 'Regular' },
          { value: 'more', title: 'High' },
          { value: 'less', title: 'Low' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light', contrast: 'normal' },
  parameters: {
    a11y: { test: 'error' },
    layout: 'padded',
    options: { storySort: { order: ['Primitives', 'Components', 'Patterns', 'Views'] } },
  },
};

export default preview;
