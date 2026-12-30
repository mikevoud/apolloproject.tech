/* Ωριαίες τιμές ενός έτους (/api/greece?prices=365): μία κλήση ανά επίσκεψη, κοινή για το «Πορτοκαλί» και τις στρατηγικές. Ζητούνται μόνο όταν ανοίξει σελίδα που τις χρειάζεται. */
import type { Day } from './dynamic';
let p: Promise<Day[]> | null = null;
export function year(): Promise<Day[]> {
  return (p ||= (async () => {
    const r = await fetch('/api/greece?prices=365'); if (!r.ok) throw new Error(String(r.status));
    const t = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens' }).format(Date.now()), l = ((await r.json()).days as Day[]).filter((d) => d.d <= t).slice(-365);
    if (l.length < 300) throw new Error('short'); return l;
  })().catch((e) => { p = null; throw e; }));
}
/** Πραγματική ηλιοφάνεια των ίδιων ημερών (Open-Meteo Archive, /api/greece?sun=365 → lib/greece-sun.js, εφεδρικά απευθείας από τον browser): W/m² ανά ώρα σε νότια επιφάνεια 30°, Αττική. Οι τελευταίες ημέρες που δεν έχουν βγει λείπουν από τον χάρτη. */
const SUN = 'apollo_sun_v1';
let s: Promise<Map<string, number[]>> | null = null;
export function sun(from: string, to: string): Promise<Map<string, number[]>> {
  return (s ||= (async () => {
    // Πρώτα από τη δική μας κοινή μνήμη (μία λήψη την ημέρα για όλους), αλλιώς απευθείας
    try { const a = await fetch('/api/greece?sun=365'); if (a.ok) { const l = (await a.json()).days as Day[]; if (l?.length >= 300) return new Map(l.map((x) => [x.d, x.h as number[]])); } } catch { /* απευθείας */ }
    // Κρατιέται στον browser μία εβδομάδα, για να μη χτυπά το όριο του Open-Meteo
    try { const c = JSON.parse(localStorage.getItem(SUN) || 'null'); if (c && c.from <= from && Date.parse(to) - Date.parse(c.to) < 7 * 864e5) return new Map(c.g as [string, number[]][]); } catch { /* χωρίς αποθήκευση */ }
    const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=37.98&longitude=23.73&start_date=${from}&end_date=${to}&hourly=global_tilted_irradiance&tilt=30&azimuth=0&timezone=Europe%2FAthens`); if (!r.ok) throw new Error(String(r.status));
    const h = (await r.json()).hourly as { time: string[]; global_tilted_irradiance: (number | null)[] }, o = new Map<string, (number | null)[]>();
    // Κάθε τιμή είναι ο μέσος όρος της προηγούμενης ώρας
    h.time.forEach((t, i) => { const d = t.slice(0, 10), k = +t.slice(11, 13), v = h.global_tilted_irradiance[i + 1] ?? null; if (!o.has(d)) o.set(d, Array(24).fill(null)); o.get(d)![k] = v; });
    const g = new Map<string, number[]>(); o.forEach((v, d) => { if (v.filter((x) => x === null).length < 2) g.set(d, v.map((x) => x ?? 0)); });
    if (g.size < 300) throw new Error('sun');
    try { localStorage.setItem(SUN, JSON.stringify({ from, to, g: [...g].map(([d, v]) => [d, v.map(Math.round)]) })); } catch { /* γεμάτη ή κλειστή αποθήκευση */ }
    return g;
  })().catch((e) => { s = null; throw e; }));
}
