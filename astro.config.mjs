import { defineConfig } from 'astro/config';
import react from '@astrojs/react';

export default defineConfig({
  site: 'https://mrjunjieli.github.io',
  output: 'static',
  devToolbar: { enabled: false },
  redirects: { '/about': '/#about' },
  integrations: [react()],
  build: { assets: '_astro' },
});
