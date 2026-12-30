import { shared } from '../lib/shared-cache.js';
import { pricesHandler } from '../lib/greece-prices.js';
import { sunHandler } from '../lib/greece-sun.js';
// Vercel Serverless Function  →  /api/greece   (used by greece_energy.html)
//
// Env var (Vercel → Project → Settings → Environment Variables), then redeploy:
//   ENTSOE_TOKEN (or ENTSIO_API_TOKEN)   your ENTSO-E Transparency Platform security token
//
// Fetches the Greek power system from the ENTSO-E Transparency Platform and returns
// the JSON the dashboard reads. The token lives only in an env var.
//
// Request budget: one refresh = 15 ENTSO-E requests (run in parallel, ~30 s).
// The response is cached on Vercel's CDN for 90 s (s-maxage), and inside a warm
// function instance too, so ENTSO-E sees about 10 requests/minute however many
// people watch the page.

const API = 'https://web-api.tp.entsoe.eu/api';
const TOKEN = () => process.env.ENTSOE_TOKEN || process.env.ENTSIO_API_TOKEN;
const ZONE = '10YGR-HTSO-----Y';
const BORDERS = { AL: '10YAL-KESH-----5', BG: '10YCA-BULGARIA-R', IT: '10Y1001A1001A788', MK: '10YMK-MEPSO----8', TR: '10YTR-TEIAS----W' };
const PSR = { B02: 'lignite', B05: 'lignite', B04: 'gas', B10: 'hydro', B11: 'hydro', B12: 'hydro', B16: 'solar', B18: 'wind', B19: 'wind' }; // rest -> other
const FUELS = ['lignite', 'gas', 'hydro', 'wind', 'solar', 'other'];
const CACHE_S = 90;
const Q = 15 * 60e3;

// Small regex reader for ENTSO-E XML (no dependencies needed in this repo)
const tag = (s, t) => { const m = s.match(new RegExp('<' + t.replace('.', '\\.') + '[^>]*>([^<]*)</')); return m ? m[1] : undefined; };
const blocks = (s, t) => [...s.matchAll(new RegExp('<' + t + '>([\\s\\S]*?)</' + t + '>', 'g'))].map(m => m[1]);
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
const fmt = t => new Date(t).toISOString().slice(0, 16).replace(/[-T:]/g, '');
const RES = { PT15M: 15, PT30M: 30, PT60M: 60 };

async function entsoe(params, tries = 2) {
  const url = API + '?' + new URLSearchParams({ securityToken: TOKEN(), ...params });
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(50e3) });
      const txt = await r.text();
      if (!r.ok) throw new Error(`${params.documentType} ${r.status}`);
      return readSeries(txt); // an Acknowledgement_MarketDocument (no data) has no TimeSeries
    } catch (e) {
      // το ENTSO-E κάποιες ώρες αργεί ή απαντά 429/5xx: μία ακόμη προσπάθεια (σύνολο < maxDuration)
      if (i >= tries || /\b(400|401|403)\b/.test(e.message)) throw e;
      await new Promise(r => setTimeout(r, 3000));
    }
  }
}

// TimeSeries -> Map(ms -> value), expanding to 15-min steps and filling A03 gaps
function points(ts, field = 'quantity') {
  const out = new Map();
  for (const p of ts.periods) {
    const start = Date.parse(p.start), end = Date.parse(p.end);
    const step = (RES[p.resolution] || 60) * 60e3;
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
const sumMaps = maps => { const o = new Map(); for (const m of maps) for (const [t, v] of m) o.set(t, (o.get(t) || 0) + v); return o; };

async function build() {
  const end = Math.floor(Date.now() / Q) * Q, start = end - 26 * 3600e3;
  const d0 = new Date(end); d0.setUTCHours(0, 0, 0, 0);
  const span = { periodStart: fmt(start), periodEnd: fmt(end) };
  const jobs = {
    gen: entsoe({ documentType: 'A75', processType: 'A16', in_Domain: ZONE, ...span }),
    load: entsoe({ documentType: 'A65', processType: 'A16', outBiddingZone_Domain: ZONE, ...span }),
    fc: entsoe({ documentType: 'A65', processType: 'A01', outBiddingZone_Domain: ZONE, periodStart: fmt(end), periodEnd: fmt(end + 13 * 3600e3) }),
    price: entsoe({ documentType: 'A44', in_Domain: ZONE, out_Domain: ZONE, periodStart: fmt(d0 - 864e5), periodEnd: fmt(+d0 + 2 * 864e5) }),
  };
  for (const [k, eic] of Object.entries(BORDERS)) {
    jobs['imp' + k] = entsoe({ documentType: 'A11', in_Domain: ZONE, out_Domain: eic, ...span });
    jobs['exp' + k] = entsoe({ documentType: 'A11', in_Domain: eic, out_Domain: ZONE, ...span });
  }
  const keys = Object.keys(jobs), got = await Promise.allSettled(Object.values(jobs));
  const R = Object.fromEntries(keys.map((k, i) => [k, got[i].status === 'fulfilled' ? got[i].value : null]));
  got.forEach((g, i) => g.status === 'rejected' && console.error(keys[i], g.reason?.message));
  if (!R.gen?.length || !R.load?.length) throw new Error('generation or load missing');

  // generation by fuel; series with outBiddingZone are pumping consumption -> skip
  const byFuel = Object.fromEntries(FUELS.map(f => [f, []])), pumpMaps = [];
  for (const ts of R.gen) {
    if (ts.consumption) { pumpMaps.push(points(ts)); continue; } // άντληση στα υδροηλεκτρικά
    byFuel[PSR[ts.psrType] || 'other'].push(points(ts));
  }
  const pump = sumMaps(pumpMaps);
  const gen = Object.fromEntries(FUELS.map(f => [f, sumMaps(byFuel[f])]));
  const load = sumMaps(R.load.map(ts => points(ts)));
  const times = [...load.keys()].filter(t => gen.gas.has(t) || gen.wind.has(t)).sort((a, b) => a - b).slice(-97);
  const tot = t => FUELS.reduce((a, f) => a + (gen[f].get(t) || 0), 0);
  const med = [...times].map(tot).sort((a, b) => a - b)[times.length >> 1];
  const series = [];
  for (const t of times) {
    if (tot(t) < 0.5 * med && series.length) { series.push({ ...series.at(-1), t }); continue; } // half-reported interval
    series.push({ t, gen: Object.fromEntries(FUELS.map(f => [f, Math.round(gen[f].get(t) || 0)])), load: Math.round(load.get(t)), pump: Math.round(pump.get(t) || 0) });
  }

  const flows = {};
  for (const k of Object.keys(BORDERS)) {
    const imp = R['imp' + k] && sumMaps(R['imp' + k].map(ts => points(ts)));
    const exp = R['exp' + k] && sumMaps(R['exp' + k].map(ts => points(ts)));
    const ts = [...new Set([...(imp?.keys() || []), ...(exp?.keys() || [])])].sort((a, b) => a - b);
    if (ts.length) { const t = ts.at(-1); flows[k] = Math.round((imp?.get(t) || 0) - (exp?.get(t) || 0)); }
  }
  const fc = R.fc ? sumMaps(R.fc.map(ts => points(ts))) : new Map();
  const pr = R.price ? new Map(R.price.flatMap(ts => [...points(ts, 'price')])) : new Map();
  return {
    zone: 'GR', sample: false, updated: Date.now(), series,
    forecast: [...fc].filter(([t]) => t > end).sort((a, b) => a[0] - b[0]).map(([t, v]) => ({ t, load: Math.round(v) })),
    prices: [...pr].sort((a, b) => a[0] - b[0]).map(([t, p]) => ({ t, p })),
    flows, plants: {},
  };
}

let memo = null, inflight = null; // per warm instance
export default async function handler(req, res) {
  if (req.query && req.query.sun) return sunHandler(req, res); // ηλιοφάνεια ενός έτους (στρατηγική Φ/Β + μπαταρία)
  if (req.query && req.query.prices) return pricesHandler(req, res); // ωριαίες τιμές 30 ημερών ή (prices=365) ενός έτους
  try {
    if (!TOKEN()) throw new Error('ENTSOE_TOKEN / ENTSIO_API_TOKEN is not set');
    if (!memo || Date.now() - memo.at > CACHE_S * 1000) {
      inflight ||= shared('greece', CACHE_S, build).then(d => (memo = { at: Date.now(), d })).finally(() => (inflight = null));
      await inflight;
    }
    res.setHeader('Cache-Control', `public, s-maxage=${CACHE_S}, stale-while-revalidate=600, stale-if-error=86400`);
    res.status(200).json(memo.d);
  } catch (e) {
    console.error(e);
    if (memo) { res.setHeader('Cache-Control', 'public, s-maxage=30'); return res.status(200).json(memo.d); }
    res.status(502).json({ error: String(e.message || e) });
  }
}

export const config = { maxDuration: 120 }; // ENTSO-E answers can take 10-40 s
