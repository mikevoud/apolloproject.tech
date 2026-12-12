// @ts-check
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: 'https://apolloproject.tech',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
});
