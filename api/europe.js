import { shared } from '../lib/shared-cache.js';
// Vercel Serverless Function  →  /api/europe   (used by europe_energy.html: «Η Ελλάδα στην Ευρώπη»)
//
// Env var: ENTSOE_TOKEN (or ENTSIO_API_TOKEN), the same token as /api/greece.
//
// For each country: day-ahead price (A44) for today and actual generation per type (A75) for the
// last 24 h → price now / average / min / max, renewable share now and over 24 h, estimated CO₂.
// 2 ENTSO-E requests per country, cached 15 minutes on Vercel's CDN and in the warm instance.

const API = 'https://web-api.tp.entsoe.eu/api';
const TOKEN = () => process.env.ENTSOE_TOKEN || process.env.ENTSIO_API_TOKEN;
const CACHE_S = 900;
const Q = 15 * 60e3;
// id: [price bidding zone, generation area]
const ZONES = {
  GR: ['10YGR-HTSO-----Y', '10YGR-HTSO-----Y'],
  BG: ['10YCA-BULGARIA-R', '10YCA-BULGARIA-R'],
  RO: ['10YRO-TEL------P', '10YRO-TEL------P'],
  HU: ['10YHU-MAVIR----U', '10YHU-MAVIR----U'],
  RS: ['10YCS-SERBIATSOV', '10YCS-SERBIATSOV'],
  HR: ['10YHR-HEP------M', '10YHR-HEP------M'],
  SI: ['10YSI-ELES-----O', '10YSI-ELES-----O'],
  IT: ['10Y1001A1001A788', '10YIT-GRTN-----B'], // τιμή: Νότια Ιταλία (ζώνη που συνδέεται με την Ελλάδα)· παραγωγή: όλη η Ιταλία
  AT: ['10YAT-APG------L', '10YAT-APG------L'],
  DE: ['10Y1001A1001A82H', '10Y1001A1001A83F'],
  PL: ['10YPL-AREA-----S', '10YPL-AREA-----S'],
  NL: ['10YNL----------L', '10YNL----------L'],
  FR: ['10YFR-RTE------C', '10YFR-RTE------C'],
  ES: ['10YES-REE------0', '10YES-REE------0'],
  PT: ['10YPT-REN------W', '10YPT-REN------W'],
};
const PSR = { B16: 'solar', B18: 'wind', B19: 'wind', B10: 'hydro', B11: 'hydro', B12: 'hydro', B01: 'otherRes', B09: 'otherRes', B13: 'otherRes', B15: 'otherRes',
  B14: 'nuclear', B04: 'gas', B03: 'gas', B02: 'coal', B05: 'coal', B07: 'coal', B08: 'coal', B06: 'oil' }; // υπόλοιπα → other
const GROUPS = ['solar', 'wind', 'hydro', 'otherRes', 'nuclear', 'gas', 'coal', 'oil', 'other'];
const RES = ['solar', 'wind', 'hydro', 'otherRes'];
const G_CO2 = { solar: 45, wind: 11, hydro: 24, otherRes: 100, nuclear: 12, gas: 420, coal: 1000, oil: 750, other: 400 }; // g/kWh, κύκλος ζωής (ενδεικτικά)

const tag = (s, t) => { const m = s.match(new RegExp('<' + t.replace('.', '\\.') + '[^>]*>([^<]*)</')); return m ? m[1] : undefined; };
const blocks = (s, t) => [...s.matchAll(new RegExp('<' + t + '>([\\s\\S]*?)</' + t + '>', 'g'))].map(m => m[1]);
const RESO = { PT15M: 15, PT30M: 30, PT60M: 60 };
function readSeries(xml) {
  return blocks(xml, 'TimeSeries').map(ts => ({
    psrType: tag(ts, 'psrType'),
    consumption: ts.includes('<outBiddingZone_Domain.mRID') && !ts.includes('<inBiddingZone_Domain.mRID'),
    periods: blocks(ts, 'Period').map(p => ({
      start: tag(p, 'start'), end: tag(p, 'end'), resolution: tag(p, 'resolution'),
      points: blocks(p, 'Point').map(x => ({ position: +tag(x, 'position'), quantity: +tag(x, 'quantity'), price: +tag(x, 'price.amount') })),
    })),
  }));
}
function points(ts, field = 'quantity') {
  const out = new Map();
  for (const p of ts.periods) {
    const start = Date.parse(p.start), end = Date.parse(p.end), step = (RESO[p.resolution] || 60) * 60e3;
    const byPos = new Map(p.points.map(x => [x.position, x[field]]));
    let last = null;
    for (let i = 1, t = start; t < end; i++, t += step) {
      if (byPos.has(i)) last = byPos.get(i);
      if (last == null) continue;
      for (let s = t; s < t + step; s += Q) out.set(s, last);
    }
  }
  return out;
}
const fmt = t => new Date(t).toISOString().slice(0, 16).replace(/[-T:]/g, '');
async function entsoe(params) {
  const r = await fetch(API + '?' + new URLSearchParams({ securityToken: TOKEN(), ...params }), { signal: AbortSignal.timeout(60e3) });
  const txt = await r.text();
  if (!r.ok) throw new Error(`${params.documentType} ${r.status}`);
  return readSeries(txt);
}
const athensDay = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/Athens' });
const r1 = v => Math.round(v * 10) / 10;

async function country(id, end) {
  const [pz, gz] = ZONES[id], d0 = new Date(end); d0.setUTCHours(0, 0, 0, 0);
  const [pr, gen] = await Promise.allSettled([
    entsoe({ documentType: 'A44', in_Domain: pz, out_Domain: pz, periodStart: fmt(+d0 - 864e5), periodEnd: fmt(+d0 + 2 * 864e5) }),
    entsoe({ documentType: 'A75', processType: 'A16', in_Domain: gz, periodStart: fmt(end - 24 * 3600e3), periodEnd: fmt(end) }),
  ]);
  const out = { id };
  if (pr.status === 'fulfilled' && pr.value.length) {
    // κάποιες ζώνες στέλνουν και 15λεπτη και ωριαία σειρά: κρατάμε την πρώτη τιμή για κάθε 15λεπτο
    const m = new Map();
    for (const ts of pr.value) for (const [t, p] of points(ts, 'price')) if (!m.has(t)) m.set(t, p);
    const today = athensDay(end), list = [...m].filter(([t]) => athensDay(t) === today).sort((a, b) => a[0] - b[0]);
    if (list.length) {
      const now = list.filter(([t]) => t <= Date.now()).at(-1) || list[0], vals = list.map(x => x[1]);
      const hourly = [];
      for (let i = 0; i < list.length; i += 4) hourly.push([list[i][0], r1(list.slice(i, i + 4).reduce((a, x) => a + x[1], 0) / Math.min(4, list.length - i))]);
      out.price = { now: r1(now[1]), avg: r1(vals.reduce((a, b) => a + b, 0) / vals.length), min: r1(Math.min(...vals)), max: r1(Math.max(...vals)), negHours: r1(vals.filter(v => v < 0).length / 4), hourly };
    }
  }
  if (gen.status === 'fulfilled' && gen.value.length) {
    const byT = new Map();
    for (const ts of gen.value) {
      if (ts.consumption) continue;
      const g = PSR[ts.psrType] || 'other';
      for (const [t, v] of points(ts)) { const o = byT.get(t) || byT.set(t, {}).get(t); o[g] = (o[g] || 0) + v; }
    }
    const times = [...byT.keys()].sort((a, b) => a - b), tot = t => GROUPS.reduce((a, g) => a + (byT.get(t)[g] || 0), 0);
    const med = times.map(tot).sort((a, b) => a - b)[times.length >> 1] || 0;
    const good = times.filter(t => tot(t) >= 0.7 * med);
    if (good.length) {
      const tNow = good.at(-1), now = byT.get(tNow), T = tot(tNow);
      const day = {}; let D = 0;
      for (const t of good) for (const g of GROUPS) { day[g] = (day[g] || 0) + (byT.get(t)[g] || 0); D += byT.get(t)[g] || 0; }
      const share = (o, total) => Object.fromEntries(GROUPS.map(g => [g, r1((o[g] || 0) / total * 100)]));
      const co2 = (o, total) => Math.round(GROUPS.reduce((a, g) => a + (o[g] || 0) * G_CO2[g], 0) / total);
      out.gen = {
        t: tNow, mw: Math.round(T),
        now: share(now, T), day: share(day, D),
        resNow: r1(RES.reduce((a, g) => a + (now[g] || 0), 0) / T * 100),
        resDay: r1(RES.reduce((a, g) => a + (day[g] || 0), 0) / D * 100),
        co2Now: co2(now, T), co2Day: co2(day, D),
      };
    }
  }
  return out;
}

async function build() {
  const end = Math.floor(Date.now() / Q) * Q;
  const ids = Object.keys(ZONES), got = await Promise.allSettled(ids.map(id => country(id, end)));
  const zones = got.map((g, i) => g.status === 'fulfilled' ? g.value : { id: ids[i] });
  got.forEach((g, i) => g.status === 'rejected' && console.error(ids[i], g.reason?.message));
  if (!zones.some(z => z.price) && !zones.some(z => z.gen)) throw new Error('no data from ENTSO-E');
  return { sample: false, updated: Date.now(), zones };
}

let memo = null, inflight = null;
export default async function handler(req, res) {
  try {
    if (!TOKEN()) throw new Error('ENTSOE_TOKEN / ENTSIO_API_TOKEN is not set');
    if (!memo || Date.now() - memo.at > CACHE_S * 1000) {
      inflight ||= shared('europe', CACHE_S, build).then(d => (memo = { at: Date.now(), d })).finally(() => (inflight = null));
      await inflight;
    }
    res.setHeader('Cache-Control', `public, s-maxage=${CACHE_S}, stale-while-revalidate=1800, stale-if-error=86400`);
    res.status(200).json(memo.d);
  } catch (e) {
    console.error(e);
    if (memo) { res.setHeader('Cache-Control', 'public, s-maxage=60'); return res.status(200).json(memo.d); }
    res.status(502).json({ error: String(e.message || e) });
  }
}

export const config = { maxDuration: 120 };
