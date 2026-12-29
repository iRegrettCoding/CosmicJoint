// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

// TODO: replace with the real domain once it's set up on Cloudflare Pages.
// Used for the sitemap, canonical URL and Open Graph image URLs.
const SITE_URL = 'https://shopfluence.souradipmaiti6.workers.dev';

export default defineConfig({
  site: SITE_URL,
  output: 'static',
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
