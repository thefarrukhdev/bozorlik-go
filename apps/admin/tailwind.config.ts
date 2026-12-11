import type { Config } from 'tailwindcss';
import bozorlikPreset from '@bozorlik/ui/tailwind-preset';

const config: Config = {
  presets: [bozorlikPreset as Config],
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
    '../../packages/ui/src/**/*.{ts,tsx}',
  ],
};

export default config;
