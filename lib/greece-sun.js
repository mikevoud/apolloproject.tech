import { shared } from './shared-cache.js';
// /api/greece?sun=365 : πραγματική ηλιοφάνεια ενός έτους για τη στρατηγική «Φ/Β + μπαταρία» (σελίδα /providers/).
// Μέσα στο api/greece.js και όχι χωριστή λειτουργία (όριο 12 λειτουργιών της Vercel). Μία λήψη την ημέρα για όλους τους επισκέπτες, ώστε να μη χτυπά το όριο του Open-Meteo.
// Πηγή: Open-Meteo Historical Weather (CC BY 4.0), W/m² σε νότια επιφάνεια 30°, Αττική, ώρα Ελλάδας. Επιστρέφει { updated, source, days: [{ d, h: [24] }] }.
const DAY = 864e5, TTL = 86400, iso = t => new Date(t).toISOString().slice(0, 10);
async function get(host, from, to) {
  const r = await fetch(`https://${host}?latitude=37.98&longitude=23.73&start_date=${iso(from)}&end_date=${iso(to)}&hourly=global_tilted_irradiance&tilt=30&azimuth=0&timezone=Europe%2FAthens`, { signal: AbortSignal.timeout(40e3) });
  if (!r.ok) throw new Error(`open-meteo ${r.status} ${(await r.text()).slice(0, 120)}`);
  return (await r.json()).hourly;
}
export function toDays(h) {
  const o = new Map();
  h.time.forEach((t, i) => { // κάθε τιμή είναι ο μέσος όρος της προηγούμενης ώρας
    const d = t.slice(0, 10), v = h.global_tilted_irradiance[i + 1];
    if (!o.has(d)) o.set(d, Array(24).fill(null));
    o.get(d)[+t.slice(11, 13)] = typeof v === 'number' ? Math.round(v) : null;
  });
  return [...o].filter(([, v]) => v.filter(x => x === null).length < 2).map(([d, v]) => ({ d, h: v.map(x => x ?? 0) }));
}
async function build() {
  const to = Date.now() - DAY, from = to - 367 * DAY;
  let days = [], err;
  for (const host of ['archive-api.open-meteo.com/v1/archive', 'historical-forecast-api.open-meteo.com/v1/forecast']) {
    try { days = toDays(await get(host, from, to)); if (days.length >= 350) break; } catch (e) { err = e; console.error(host, e.message); }
  }
  if (days.length < 300) throw err || new Error('no sun data');
  return { updated: Date.now(), source: 'Open-Meteo, CC BY 4.0', days };
}
let memo = null, inflight = null;
// ?sun=stats&models=…&from=2016&to=2025 : στατιστικά ανά μήνα για το src/data/sun-stats.json (τρέχει μόνο με το χέρι, από το API check)
async function stats(q) {
  const y0 = Math.max(2010, +q.from || 2016), y1 = Math.min(2025, +q.to || 2025), m = /^[a-z0-9_]{1,20}$/.test(q.models || '') ? q.models : 'era5', D = Array.from({ length: 12 }, () => []);
  for (let y = y0; y <= y1; y++) {
    const r = await fetch(`https://archive-api.open-meteo.com/v1/archive?latitude=37.98&longitude=23.73&start_date=${y}-01-01&end_date=${y}-12-31&hourly=global_tilted_irradiance&tilt=30&azimuth=0&timezone=Europe%2FAthens&models=${m}`, { signal: AbortSignal.timeout(40e3) });
    if (!r.ok) throw new Error(`open-meteo ${r.status} ${(await r.text()).slice(0, 120)}`);
    const by = Array.from({ length: 12 }, () => []); toDays((await r.json()).hourly).forEach(x => by[+x.d.slice(5, 7) - 1].push(x.h.reduce((a, b) => a + b, 0)));
    by.forEach((l, i) => D[i].push(l));
  }
  const mean = l => l.reduce((a, b) => a + b, 0) / l.length, r1 = x => Math.round(x * 10) / 10;
  return { from: y0, to: y1, models: m, months: D.map(ys => {
    const all = ys.flat().sort((a, b) => a - b), c = all[Math.floor(all.length * 0.9)], run = l => { let b = 0, k = 0; for (const x of l) { k = x < c / 2 ? k + 1 : 0; b = Math.max(b, k); } return b; };
    const n = Math.max(...ys.map(l => l.length));
    return { dark: r1(mean(ys.map(l => l.filter(x => x < c / 4).length))), low: r1(mean(ys.map(l => l.filter(x => x >= c / 4 && x < c / 2).length))), run: r1(mean(ys.map(run))),
      max: Math.max(...ys.map(l => l.filter(x => x < c / 4).length)), clear: c, q: Array.from({ length: n }, (_, i) => Math.round(all[Math.floor((i + 0.5) / n * all.length)] / 10)) };
  }) };
}
export async function sunHandler(req, res) {
  if (req.query.sun === 'stats') { try { return res.status(200).json(await stats(req.query)); } catch (e) { return res.status(502).json({ error: String(e.message || e) }); } }
  try {
    if (!memo || Date.now() - memo.at > TTL * 1000) {
      inflight ||= shared('greece-sun-year', TTL, build).then(d => (memo = { at: Date.now(), d })).finally(() => (inflight = null));
      await inflight;
    }
    res.setHeader('Cache-Control', `public, s-maxage=${TTL}, stale-while-revalidate=172800, stale-if-error=604800`);
    res.status(200).json(memo.d);
  } catch (e) {
    console.error(e);
    if (memo) { res.setHeader('Cache-Control', 'public, s-maxage=600'); return res.status(200).json(memo.d); }
    res.setHeader('Cache-Control', 'public, s-maxage=60'); res.status(502).json({ error: String(e.message || e) });
  }
}
