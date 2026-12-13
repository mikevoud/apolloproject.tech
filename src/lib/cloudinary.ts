import { SITE } from '../config/site';

/**
 * Φτιάχνει URL εικόνας Cloudinary με αυτόματη μορφή/ποιότητα και μέγεθος.
 *
 *   cld('folder/photo')                       → public id που ανέβηκε στο Cloudinary
 *   cld('https://res.cloudinary.com/.../x.png') → υπάρχον πλήρες URL (προστίθενται οι ρυθμίσεις)
 *   cld(id, { w: 600, h: 400, crop: 'fill' })
 *
 * Οτιδήποτε δεν είναι Cloudinary επιστρέφεται όπως είναι.
 */
export interface CldOptions { w?: number; h?: number; crop?: 'fill' | 'fit' | 'limit' | 'pad' | 'thumb'; q?: string; }

export function cld(src: string, o: CldOptions = {}): string {
  if (!src) return src;
  // τοπικά αρχεία του public/ (π.χ. /files/previews/...) μένουν όπως είναι
  if (src.startsWith('/files/')) return src;
  const t = ['f_auto', `q_${o.q ?? 'auto'}`];
  if (o.w) t.push(`w_${o.w}`);
  if (o.h) t.push(`h_${o.h}`);
  t.push(`c_${o.crop ?? 'limit'}`);
  const tr = t.join(',');

  const base = `https://res.cloudinary.com/${SITE.cloudinary.cloudName}/image/upload/`;
  if (/^https?:\/\//.test(src)) {
    const m = src.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/);
    if (!m) return src;
    // αν έχει ήδη μετασχηματισμούς (π.χ. w_300,...) δεν τους πειράζουμε
    if (/^[a-z]{1,3}_[^/]+\//.test(m[2]) && !/^v\d+\//.test(m[2])) return src;
    return m[1] + tr + '/' + m[2];
  }
  return base + tr + '/' + src.replace(/^\//, '');
}

/** srcset για responsive εικόνες. */
export function cldSrcset(src: string, widths = [320, 640, 960, 1280], o: CldOptions = {}): string {
  return widths.map((w) => `${cld(src, { ...o, w })} ${w}w`).join(', ');
}
