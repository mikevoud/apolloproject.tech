/* Κοινό RSS των οδηγών (src/pages/rss.xml.ts και src/pages/en/rss.xml.ts) */
import rss from '@astrojs/rss';
import { getCollection } from 'astro:content';
import { SITE } from '../config/site';

export async function guidesFeed(lang: 'el' | 'en', site: URL | undefined) {
  const guides = (await getCollection('guides', (g) => g.id.startsWith(lang + '/') && !g.data.draft)).sort((a, b) => +b.data.date - +a.data.date);
  return rss({
    title: lang === 'el' ? `${SITE.name} – Οδηγοί` : `${SITE.name} – Guides`,
    description: lang === 'el' ? 'Οδηγοί για αυτόνομα φωτοβολταϊκά με Victron, από την κατασκευή του apolloproject.tech' : 'Guides to off-grid solar with Victron, from the apolloproject.tech build',
    site: site ?? SITE.url,
    customData: `<language>${lang === 'el' ? 'el-GR' : 'en-US'}</language>`,
    items: guides.map((g) => ({
      title: g.data.title,
      description: g.data.description,
      pubDate: g.data.date,
      link: `${lang === 'en' ? '/en' : ''}/guides/${g.id.split('/').slice(1).join('/')}/`,
    })),
  });
}
