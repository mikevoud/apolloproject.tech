import { shared } from './shared-cache.js';
// /api/greece?prices=30   (σελίδα /providers/, πορτοκαλί προγράμματα). Μέσα στο api/greece.js και όχι χωριστή λειτουργία:
// το δωρεάν πλάνο της Vercel δέχεται έως 12 λειτουργίες ανά έκδοση.
//
// Ωριαίες τιμές εκκαθάρισης αγοράς επόμενης ημέρας (ΤΕΑ) για την Ελλάδα: 31 ημέρες πίσω, σήμερα και αύριο (όταν βγει).
// Πηγή: ENTSO-E (A44, ENTSOE_TOKEN ή ENTSIO_API_TOKEN). Αν δεν απαντήσει: Energy-Charts (χωρίς κλειδί, CC BY 4.0).
// Τα 15λεπτα γίνονται μέσος όρος ώρας. Επιστρέφει { updated, source, days: [{ d: 'YYYY-MM-DD', h: [24 τιμές €/MWh ή null] }] } σε ώρα Ελλάδας.
const ZONE = '10YGR-HTSO-----Y', DAY = 864e5, CACHE_S = 1800;
const TOKEN = () => process.env.ENTSOE_TOKEN || process.env.ENTSIO_API_TOKEN;
const RES = { PT15M: 15, PT30M: 30, PT60M: 60 };
const tag = (s, t) => (s.match(new RegExp('<' + t.replace('.', '\\.') + '[^>]*>([^<]*)</')) || [])[1];
const blocks = (s, t) => [...s.matchAll(new RegExp('<' + t + '>([\\s\\S]*?)</' + t + '>', 'g'))].map(m => m[1]);
const stamp = t => new Date(t).toISOString().slice(0, 16).replace(/[-T:]/g, '');

async function fromEntsoe(from, to) {
  if (!TOKEN()) throw new Error('no token');
  const q = new URLSearchParams({ securityToken: TOKEN(), documentType: 'A44', in_Domain: ZONE, out_Domain: ZONE, periodStart: stamp(from), periodEnd: stamp(to) });
  const r = await fetch('https://web-api.tp.entsoe.eu/api?' + q, { signal: AbortSignal.timeout(50e3) });
  if (!r.ok) throw new Error('A44 ' + r.status);
  const out = new Map();
  for (const p of blocks(await r.text(), 'Period')) {
    const start = Date.parse(tag(p, 'start')), end = Date.parse(tag(p, 'end')), step = (RES[tag(p, 'resolution')] || 60) * 60e3;
    const by = new Map(blocks(p, 'Point').map(x => [+tag(x, 'position'), +tag(x, 'price.amount')]));
    let last = null; // A03: όσα λείπουν έχουν την προηγούμενη τιμή
    for (let i = 1, t = start; t < end; i++, t += step) { if (by.has(i)) last = by.get(i); if (last != null) out.set(t, last); }
  }
  return out;
}
async function fromEnergyCharts(from, to) {
  const iso = t => new Date(t).toISOString().slice(0, 10);
  const r = await fetch(`https://api.energy-charts.info/price?bzn=GR&start=${iso(from)}&end=${iso(to)}`, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(30e3) });
  if (!r.ok) throw new Error('energy-charts ' + r.status);
  const j = await r.json();
  return new Map((j.unix_seconds || []).map((s, i) => [s * 1000, j.price[i]]).filter(x => typeof x[1] === 'number'));
}
const F = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' });
export function toDays(map) {
  const days = new Map();
  for (const [t, p] of map) {
    const o = Object.fromEntries(F.formatToParts(t).map(x => [x.type, x.value])), d = `${o.year}-${o.month}-${o.day}`, h = +o.hour;
    if (!days.has(d)) days.set(d, Array.from({ length: 24 }, () => []));
    days.get(d)[h].push(p);
  }
  return [...days].sort((a, b) => (a[0] < b[0] ? -1 : 1))
    .map(([d, hs]) => ({ d, h: hs.map(x => (x.length ? Math.round(x.reduce((a, b) => a + b, 0) / x.length * 100) / 100 : null)) }))
    .filter(x => x.h.filter(v => v !== null).length >= 23); // η ημέρα αλλαγής ώρας έχει 23
}
async function build() {
  const now = new Date(), d0 = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const from = d0 - 33 * DAY, to = d0 + 2 * DAY;
  let map = null, source = 'ENTSO-E';
  try { map = await fromEntsoe(from, to); } catch (e) { console.error('entsoe', e.message); }
  if (!map || toDays(map).length < 25) { map = await fromEnergyCharts(from, to); source = 'Energy-Charts (Fraunhofer ISE), CC BY 4.0'; }
  const days = toDays(map).slice(-33);
  if (!days.length) throw new Error('no prices');
  return { updated: Date.now(), source, days };
}

let memo = null, inflight = null;
export async function pricesHandler(req, res) {
  try {
    if (!memo || Date.now() - memo.at > CACHE_S * 1000) {
      inflight ||= shared('greece-prices', CACHE_S, build).then(d => (memo = { at: Date.now(), d })).finally(() => (inflight = null));
      await inflight;
    }
    res.setHeader('Cache-Control', `public, s-maxage=${CACHE_S}, stale-while-revalidate=3600, stale-if-error=86400`);
    res.status(200).json(memo.d);
  } catch (e) {
    console.error(e);
    if (memo) { res.setHeader('Cache-Control', 'public, s-maxage=60'); return res.status(200).json(memo.d); }
    res.status(502).json({ error: String(e.message || e) });
  }
}
