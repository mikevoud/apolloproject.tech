// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

export default defineConfig({
  site: 'https://www.apolloproject.tech',
  trailingSlash: 'ignore',
  build: { format: 'directory' },
  /* sitemap-index.xml (+ sitemap-0.xml) με ελληνικές/αγγλικές εκδόσεις κάθε σελίδας (hreflang) */
  integrations: [sitemap({
    i18n: { defaultLocale: 'el', locales: { el: 'el-GR', en: 'en-US' } },
    filter: (p) => !/\/(404|shop)\//.test(p),
    serialize(item) {
      const u = item.url;
      item.changefreq = /\/(live|greece|sun)\/$/.test(u) ? 'hourly' : /\/guides\//.test(u) ? 'monthly' : 'weekly';
      item.priority = /^https:\/\/[^/]+\/(en\/)?$/.test(u) ? 1.0 : /\/guides\/[^/]+\/$/.test(u) ? 0.8 : 0.6;
      return item;
    },
  })],
});
