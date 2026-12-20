import { shared, getJSON, setJSON, lockTTL } from '../lib/shared-cache.js';
// Vercel Serverless Function  →  /api/europe-grid   (europe_grid.html: «Ενέργεια στην Ευρώπη»)
//
// Env var: ENTSOE_TOKEN (ή ENTSIO_API_TOKEN), το ίδιο κλειδί με /api/greece.
//
// Για 28 χώρες από το ENTSO-E: τιμή επόμενης ημέρας (A44, σήμερα + αύριο όταν βγει), παραγωγή ανά τύπο (A75, 24 ώρες),
// φορτίο (A65, 24 ώρες) και εγκατεστημένη ισχύς ανά τύπο (A68, φορά τη μέρα). Βγάζει ανά χώρα: τιμή, μίγμα τώρα και πριν
// από μία ώρα, ΑΠΕ, CO₂, φορτίο, «σήμερα» (GWh, ΑΠΕ, CO₂, αξία αγοράς), λειτουργούν/εγκατεστημένα, και σύνολα Ευρώπης ανά ώρα.
// Cache 15 λεπτά (CDN + ζεστό instance)· εγκατεστημένη ισχύς 24 ώρες.
// Η Μ. Βρετανία δεν δημοσιεύει πια στο ENTSO-E: εμφανίζεται χωρίς δεδομένα.

const API = 'https://web-api.tp.entsoe.eu/api';
const TOKEN = () => process.env.ENTSOE_TOKEN || process.env.ENTSIO_API_TOKEN;
const CACHE_S = 900, CAP_S = 86400, Q = 15 * 60e3;
// id: [ζώνη τιμής, περιοχή παραγωγής/φορτίου]
const ZONES = {
  AT: ['10YAT-APG------L', '10YAT-APG------L'], BE: ['10YBE----------2', '10YBE----------2'], BG: ['10YCA-BULGARIA-R', '10YCA-BULGARIA-R'],
  CH: ['10YCH-SWISSGRIDZ', '10YCH-SWISSGRIDZ'], CZ: ['10YCZ-CEPS-----N', '10YCZ-CEPS-----N'], DE: ['10Y1001A1001A82H', '10Y1001A1001A83F'],
  DK: ['10YDK-1--------W', '10Y1001A1001A65H'], EE: ['10Y1001A1001A39I', '10Y1001A1001A39I'], ES: ['10YES-REE------0', '10YES-REE------0'],
  FI: ['10YFI-1--------U', '10YFI-1--------U'], FR: ['10YFR-RTE------C', '10YFR-RTE------C'], GR: ['10YGR-HTSO-----Y', '10YGR-HTSO-----Y'],
  HR: ['10YHR-HEP------M', '10YHR-HEP------M'], HU: ['10YHU-MAVIR----U', '10YHU-MAVIR----U'], IE: ['10Y1001A1001A59C', '10YIE-1001A00010'],
  IT: ['10Y1001A1001A73I', '10YIT-GRTN-----B'], LT: ['10YLT-1001A0008Q', '10YLT-1001A0008Q'], LV: ['10YLV-1001A00074', '10YLV-1001A00074'],
  NL: ['10YNL----------L', '10YNL----------L'], NO: ['10YNO-1--------2', '10YNO-0--------C'], PL: ['10YPL-AREA-----S', '10YPL-AREA-----S'],
  PT: ['10YPT-REN------W', '10YPT-REN------W'], RO: ['10YRO-TEL------P', '10YRO-TEL------P'], RS: ['10YCS-SERBIATSOV', '10YCS-SERBIATSOV'],
  SE: ['10Y1001A1001A46L', '10YSE-1--------K'], SI: ['10YSI-ELES-----O', '10YSI-ELES-----O'], SK: ['10YSK-SEPS-----K', '10YSK-SEPS-----K'],
  BA: [null, '10YBA-JPCC-----D'],
};
// τιμή: DK = DK1, IT = Βόρεια Ιταλία, NO = NO1 (Όσλο), SE = SE3 (Στοκχόλμη)
const PSR = { B16: 'solar', B18: 'wind', B19: 'wind', B10: 'hydro', B11: 'hydro', B12: 'hydro', B01: 'biomass', B09: 'otherRes', B13: 'otherRes', B15: 'otherRes',
  B14: 'nuclear', B04: 'gas', B03: 'gas', B02: 'lignite', B05: 'hardcoal', B07: 'hardcoal', B08: 'hardcoal', B06: 'oil', B17: 'waste' };
const GROUPS = ['solar', 'wind', 'hydro', 'biomass', 'otherRes', 'nuclear', 'gas', 'lignite', 'hardcoal', 'oil', 'waste', 'other'];
const RES = ['solar', 'wind', 'hydro', 'biomass', 'otherRes'];
const G_CO2 = { solar: 45, wind: 11, hydro: 24, biomass: 230, otherRes: 38, nuclear: 12, gas: 490, lignite: 1050, hardcoal: 820, oil: 650, waste: 500, other: 400 }; // g/kWh κύκλου ζωής (IPCC, ενδεικτικά)

const tag = (s, t) => { const m = s.match(new RegExp('<' + t.replace('.', '\\.') + '[^>]*>([^<]*)</')); return m ? m[1] : undefined; };
const blocks = (s, t) => [...s.matchAll(new RegExp('<' + t + '>([\\s\\S]*?)</' + t + '>', 'g'))].map(m => m[1]);
const RESO = { PT15M: 15, PT30M: 30, PT60M: 60, P1Y: 525600 };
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
// ENTSO-E: έως 24 αιτήματα ταυτόχρονα (κάθε απάντηση αργεί 15–30΄΄, άρα μετράει ο παραλληλισμός, όχι ο αριθμός) και μία ακόμη προσπάθεια όταν αργεί ή απαντά 429/5xx
let active = 0; const waiting = []; let TIMES = []; // διάρκεια αιτημάτων για τα διαγνωστικά
const slot = () => active < 24 ? (active++, Promise.resolve()) : new Promise(r => waiting.push(r));
const free = () => { const n = waiting.shift(); n ? n() : active--; };
async function entsoe(params, tries = 2) {
  const url = API + '?' + new URLSearchParams({ securityToken: TOKEN(), ...params });
  for (let i = 1; ; i++) {
    await slot();
    const q0 = Date.now();
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(55e3) });
      const txt = await r.text();
      TIMES.push([params.documentType, Date.now() - q0, r.status, txt.length]);
      if (!r.ok) throw new Error(`${params.documentType} ${r.status}`);
      return readSeries(txt);
    } catch (e) {
      if (!/ \d{3}$/.test(e.message)) TIMES.push([params.documentType, Date.now() - q0, e.name]);
      if (i >= tries || e.name === 'TimeoutError' || /\b(400|401|403)\b/.test(e.message)) throw e; // όχι επανάληψη μετά από αργή απάντηση
      await new Promise(r => setTimeout(r, 3000));
    } finally { free(); }
  }
}
const cetDay = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'Europe/Brussels' });
const r1 = v => Math.round(v * 10) / 10;
const H = 36e5;

async function country(id, end) {
  const [pz, gz] = ZONES[id], d0 = new Date(end); d0.setUTCHours(0, 0, 0, 0);
  const [pr, gen, ld] = await Promise.allSettled([
    pz ? entsoe({ documentType: 'A44', in_Domain: pz, out_Domain: pz, periodStart: fmt(+d0 - 864e5), periodEnd: fmt(+d0 + 2 * 864e5) }) : Promise.reject(new Error('no price zone')),
    entsoe({ documentType: 'A75', processType: 'A16', in_Domain: gz, periodStart: fmt(end - 26 * H), periodEnd: fmt(end) }),
    entsoe({ documentType: 'A65', processType: 'A16', outBiddingZone_Domain: gz, periodStart: fmt(end - 26 * H), periodEnd: fmt(end) }),
  ]);
  const out = { id }, hours = {};
  const err = [pr, gen, ld].filter(x => x.status === 'rejected' && !/no price zone/.test(x.reason?.message)).map(x => String(x.reason?.message || x.reason).slice(0, 60));
  if (err.length) out.err = err;
  const today = cetDay(end), tom = cetDay(end + 864e5);
  let pm = new Map();
  if (pr.status === 'fulfilled' && pr.value.length) {
    for (const ts of pr.value) for (const [t, p] of points(ts, 'price')) if (!pm.has(t)) pm.set(t, p);
    const day = d => [...pm].filter(([t]) => cetDay(t) === d).sort((a, b) => a[0] - b[0]);
    const hourly = l => { const h = []; for (let i = 0; i < l.length; i += 4) { const s = l.slice(i, i + 4); h.push([s[0][0], r1(s.reduce((a, x) => a + x[1], 0) / s.length)]); } return h; };
    const L = day(today), T = day(tom);
    if (L.length) {
      const now = L.filter(([t]) => t <= Date.now()).at(-1) || L[0], v = L.map(x => x[1]);
      out.price = { now: r1(now[1]), avg: r1(v.reduce((a, b) => a + b, 0) / v.length), min: r1(Math.min(...v)), max: r1(Math.max(...v)), hourly: hourly(L) };
    }
    if (T.length >= 80) {
      const h = hourly(T), lo = h.reduce((a, x) => x[1] < a[1] ? x : a), hi = h.reduce((a, x) => x[1] > a[1] ? x : a);
      out.tomorrow = { avg: r1(h.reduce((a, x) => a + x[1], 0) / h.length), min: lo[1], minT: lo[0], max: hi[1], maxT: hi[0] };
    }
  }
  const lm = new Map();
  if (ld.status === 'fulfilled') for (const ts of ld.value) for (const [t, v] of points(ts)) lm.set(t, (lm.get(t) || 0) + v);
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
      const tNow = good.at(-1), tPrev = good.filter(t => t <= tNow - H).at(-1) ?? good[0];
      const round = o => Object.fromEntries(GROUPS.map(g => [g, Math.round(o[g] || 0)]));
      const now = byT.get(tNow), T = tot(tNow), day = {}; let D = 0;
      for (const t of good.filter(t => t > tNow - 24 * H)) for (const g of GROUPS) { day[g] = (day[g] || 0) + (byT.get(t)[g] || 0); D += byT.get(t)[g] || 0; }
      const co2 = (o, total) => Math.round(GROUPS.reduce((a, g) => a + (o[g] || 0) * G_CO2[g], 0) / total);
      const res = o => RES.reduce((a, g) => a + (o[g] || 0), 0);
      // σήμερα από τα μεσάνυχτα (ώρα Κεντρικής Ευρώπης)
      let e = 0, er = 0, ec = 0, val = 0, lw = 0;
      for (const t of good) {
        if (cetDay(t) !== today) continue;
        const o = byT.get(t), g = tot(t) / 4; e += g; er += res(o) / 4; ec += GROUPS.reduce((a, k) => a + (o[k] || 0) * G_CO2[k], 0) / 4 / 1e3; // t CO₂ (MW·¼h × g/kWh = kg)
        const p = pm.get(t), l = lm.get(t) ?? tot(t); if (p != null) { val += l / 4 * p; lw += l / 4; }
      }
      out.gen = {
        t: tNow, mw: Math.round(T), now: round(now), prev: round(byT.get(tPrev)),
        day: Object.fromEntries(GROUPS.map(g => [g, r1((day[g] || 0) / D * 100)])),
        resNow: r1(res(now) / T * 100), resDay: r1(res(day) / D * 100), co2Now: co2(now, T), co2Day: co2(day, D),
      };
      out.today = { gwh: r1(e / 1000), resGwh: r1(er / 1000), co2t: Math.round(ec), value: Math.round(val), loadMwh: Math.round(lw) };
      // ωριαία σύνολα για τα σύνολα της Ευρώπης
      for (const t of good) { if (t % H) continue; const o = byT.get(t); hours[t] = { gen: tot(t), res: res(o), load: lm.get(t) ?? null }; }
    }
  }
  if (lm.size) { const lt = Math.max(...lm.keys()); out.load = { t: lt, mw: Math.round(lm.get(lt)), prev: Math.round(lm.get(lt - H) ?? lm.get(lt)) }; }
  return { out, hours };
}

/* εγκατεστημένη ισχύς ανά τύπο (A68), μία φορά τη μέρα */
// σε δόσεις των 6 χωρών, κάθε χώρα ανανεώνεται μία φορά τη μέρα· τα κομμάτια στο «europe-cap-parts»
async function capacities() {
  const y = new Date().getUTCFullYear(), parts = (await getJSON('europe-cap-parts').catch(() => null)) || {};
  const todo = Object.keys(ZONES).filter(id => !parts[id] || Date.now() - parts[id].at > CAP_S * 1000).slice(0, 6);
  await Promise.allSettled(todo.map(async id => {
    const ts = await entsoe({ documentType: 'A68', processType: 'A33', in_Domain: ZONES[id][1], periodStart: `${y}01010000`, periodEnd: `${y + 1}01010000` });
    const o = {};
    for (const s of ts) { const g = PSR[s.psrType] || 'other'; const v = [...points(s).values()].at(-1); if (v) o[g] = (o[g] || 0) + v; }
    parts[id] = { at: Date.now(), d: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.round(v)])) };
  }).map(p => p.catch(e => console.error('cap', e.message))));
  if (todo.length) await setJSON('europe-cap-parts', parts, 3 * 86400).catch(() => {});
  const d = {}; for (const [id, p] of Object.entries(parts)) if (p.d && Object.keys(p.d).length) d[id] = p.d;
  return { d, pending: Object.keys(ZONES).length - Object.keys(d).length };
}

/* Ανανέωση σε δόσεις: κάθε φορά έως PER_CALL χώρες (οι πιο παλιές πρώτα), μέσα σε 70΄΄. Τα δεδομένα κάθε χώρας μένουν στο
   κλειδί «europe-grid-parts» της κοινής μνήμης, οπότε η σελίδα δείχνει πάντα όλες όσες έχουν φορτωθεί. Όσο λείπουν χώρες,
   η επόμενη ανανέωση γίνεται σε 1 λεπτό (ttlS) αντί για 15. Έτσι μένουμε μακριά από το όριο του ENTSO-E και της Vercel. */
const PER_CALL = 8, FRESH_MS = 14 * 60e3;
const note = d => setJSON('europe-grid-diag', { at: Date.now(), ...d }, 86400).catch(() => {});
async function build() {
  try { return await build0(); } catch (e) { await note({ step: 'error', err: String(e.message || e) }); throw e; }
}
async function build0() {
  const end = Math.floor(Date.now() / Q) * Q, ids = Object.keys(ZONES), t0 = Date.now();
  TIMES = []; await note({ step: 'start' });
  const parts = (await getJSON('europe-grid-parts').catch(() => null)) || {};
  const todo = ids.filter(id => !parts[id] || Date.now() - parts[id].at > FRESH_MS).sort((a, b) => (parts[a]?.at || 0) - (parts[b]?.at || 0)).slice(0, PER_CALL);
  const late = () => new Promise((_, no) => setTimeout(() => no(new Error('timeout 70s')), Math.max(1000, 70e3 - (Date.now() - t0))));
  const got = await Promise.allSettled(todo.map(id => Promise.race([country(id, end), late()])));
  got.forEach((g, i) => {
    const id = todo[i], old = parts[id];
    if (g.status === 'fulfilled' && g.value.out.gen) parts[id] = { at: Date.now(), out: g.value.out, hours: g.value.hours };
    else parts[id] = { at: Date.now() - FRESH_MS + 5 * 60e3, out: old?.out || { id }, hours: old?.hours || {}, // ξαναδοκιμάζει σε ~5 λεπτά
      err: g.status === 'fulfilled' ? (g.value.out.err || ['no generation data']) : [String(g.reason?.message || g.reason).slice(0, 60)] };
    if (parts[id].err) console.error('europe-grid', id, parts[id].err.join(' | '));
  });
  const w = await setJSON('europe-grid-parts', parts).catch(e => 'error: ' + e.message);
  await note({ step: 'fetched', todo, ms: Date.now() - t0, write: w, ok: todo.filter(id => parts[id].out.gen && !parts[id].err), times: TIMES.slice(0, 40) });
  const zones = [], H2 = {}, oldest = Date.now() - 6 * H;
  for (const id of ids) {
    const p = parts[id];
    if (!p || !p.out.gen || p.at < oldest) { zones.push({ id, ...(p?.err ? { err: p.err } : {}) }); continue; }
    zones.push({ ...p.out, ...(p.err ? { err: p.err } : {}) });
    for (const [t, h] of Object.entries(p.hours || {})) { const a = H2[t] || (H2[t] = { n: 0, gen: 0, res: 0, load: 0, ln: 0 }); a.n++; a.gen += h.gen; a.res += h.res; if (h.load != null) { a.load += h.load; a.ln++; } }
  }
  const pending = zones.filter(z => !z.gen).length;
  if (pending === zones.length) throw new Error('no data from ENTSO-E yet: ' + (zones.find(z => z.err)?.err || []).join(' | '));
  const nMax = Math.max(0, ...Object.values(H2).map(h => h.n));
  const series = Object.entries(H2).filter(([, h]) => h.n >= nMax * 0.85).map(([t, h]) => ({ t: +t, gen: Math.round(h.gen), res: Math.round(h.res), load: Math.round(h.load * h.n / Math.max(1, h.ln)), n: h.n })).sort((a, b) => a.t - b.t);
  return { sample: false, updated: Date.now(), pending, ttlS: pending ? 60 : CACHE_S, zones, series, groups: GROUPS, co2: G_CO2 };
}

let memo = null, inflight = null;
export default async function handler(req, res) {
  try {
    if (!TOKEN()) throw new Error('ENTSOE_TOKEN / ENTSIO_API_TOKEN is not set');
    if (req.query && req.query.diag) { // κατάσταση των δόσεων από την κοινή μνήμη, χωρίς αιτήματα στο ENTSO-E
      const parts = (await getJSON('europe-grid-parts').catch(e => ({ _error: e.message }))) || {};
      res.setHeader('Cache-Control', 'no-store');
      const entry = await getJSON('europe-grid').catch(e => ({ e: e.message }));
      return res.status(200).json({ now: Date.now(), diag: await getJSON('europe-grid-diag').catch(e => e.message), lockTTL: await lockTTL('europe-grid'),
        entry: entry && { at: entry.at, ageMin: entry.at && Math.round((Date.now() - entry.at) / 6e4), ttl: entry.ttl, pending: entry.d && entry.d.pending, e: entry.e }, parts: Object.fromEntries(Object.entries(parts).map(([id, p]) => [id, p && p.at ? { ageMin: Math.round((Date.now() - p.at) / 6e4), gen: !!(p.out && p.out.gen), err: p.err } : p])) });
    }
    if (req.query && req.query.part === 'cap') {
      const c = await capacities();
      res.setHeader('Cache-Control', `public, s-maxage=${c.pending ? 120 : 86400}, stale-while-revalidate=86400, stale-if-error=604800`);
      return res.status(200).json(c.d);
    }
    if (!memo || Date.now() - memo.at > (memo.d.ttlS || CACHE_S) * 1000) {
      inflight ||= shared('europe-grid', CACHE_S, build).then(d => (memo = { at: Date.now(), d })).finally(() => (inflight = null));
      await inflight;
    }
    res.setHeader('Cache-Control', `public, s-maxage=${memo.d.ttlS || CACHE_S}, stale-while-revalidate=1800, stale-if-error=86400`);
    res.status(200).json(memo.d);
  } catch (e) {
    console.error(e);
    if (memo) { res.setHeader('Cache-Control', 'public, s-maxage=60'); return res.status(200).json(memo.d); }
    res.status(502).json({ error: String(e.message || e) });
  }
}

export const config = { maxDuration: 120 };
