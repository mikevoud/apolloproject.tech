import { url, type Lang } from '../i18n';

/** Παλιά ονόματα αρχείων → νέες διαδρομές (χρησιμοποιείται και από το vercel.json για redirects). */
export const LEGACY_ROUTES: Record<string, string> = {
  'index.html': '/',
  'system_components.html': '/components/',
  'production_calculator.html': '/calculator/',
};

/** Διορθώνει τα παλιά links μέσα σε κομμάτια HTML που μεταφέρθηκαν αυτούσια. */
export function fixLinks(html: string, lang: Lang): string {
  return html.replace(/href="([a-z_]+\.html)"/g, (m, f: string) => {
    if (LEGACY_ROUTES[f]) return `href="${url(lang, LEGACY_ROUTES[f])}"`;
    if (f === 'greece_energy.html') return m;
    return `href="${url(lang, '/project/' + f.replace('.html', '').replace(/_/g, '-') + '/')}"`;
  });
}
