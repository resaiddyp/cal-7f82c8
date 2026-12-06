import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config';

// icône pleine page sur fond sombre (iOS arrondit lui-même les coins)
const dark = { background: '#15151f' };
export default defineConfig({
  preset: {
    ...minimal2023Preset,
    maskable: { ...minimal2023Preset.maskable, padding: 0, resizeOptions: dark },
    apple: { ...minimal2023Preset.apple, padding: 0, resizeOptions: dark },
  },
  images: ['public/icon.svg'],
});
