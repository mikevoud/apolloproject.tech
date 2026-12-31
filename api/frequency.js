// Vercel Serverless Function  →  /api/frequency   (greece_numbers.html, js/gr-status.js)
//
// Συχνότητα του συγχρονισμένου δικτύου ηπειρωτικής Ευρώπης (ίδια και στην Ελλάδα), από το Energy-Charts
// (Fraunhofer ISE, μέτρηση στο Freiburg, ανά 1 δευτερόλεπτο, άδεια CC BY 4.0). Χωρίς κλειδί.
// Το Energy-Charts επιτρέπει ~2 αιτήματα/λεπτό: cache 60 δευτ. στο CDN της Vercel και στο ζεστό instance.
// Επιστρέφει: now, min/max/avg 30 λεπτών, series (ανά 5 δευτ.), last (τα τελευταία 120 δευτ. ανά 1 δευτ.).

const URL_V2 = 'https://api.energy-charts.info/v2/frequency';
const URL_V1 = 'https://api.energy-charts.info/frequency';
const CACHE_S = 60;

// Δέχεται και τη μορφή v2 (data[{timestamp, values}]) και τη v1 (unix_seconds + πίνακας τιμών)
function parse(j) {
  const out = [];
  if (j && Array.isArray(j.data)) {
    for (const d of j.data) {
      const t = Date.parse(d.timestamp);
      let v = d.values;
      if (v && typeof v === 'object' && !Array.isArray(v)) v = Object.values(v);
      if (Array.isArray(v)) v = v.find(x => typeof x === 'number');
      if (isFinite(t) && typeof v === 'number') out.push([t, v]);
    }
  } else if (j && Array.isArray(j.unix_seconds)) {
    const vals = j.data || j.frequency || Object.values(j).find(a => Array.isArray(a) && a !== j.unix_seconds);
    j.unix_seconds.forEach((s, i) => { const v = vals && vals[i]; if (typeof v === 'number') out.push([s * 1000, v]); });
  }
  return out.filter(p => p[1] > 49 && p[1] < 51).sort((a, b) => a[0] - b[0]);
}

async function build(hours) {
  const end = Math.floor(Date.now() / 1000), start = end - (hours ? hours * 3600 : 40 * 60);
  const q = `?region=DE-Freiburg&start=${start}&end=${end}`;
  let pts = [];
  for (const u of [URL_V2 + q, URL_V1 + q]) {
    try {
      const r = await fetch(u, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(hours ? 20e3 : 8e3) });
      if (!r.ok) continue;
      pts = parse(await r.json());
      if (pts.length) break;
    } catch (e) { console.error(u, e.message); }
  }
  if (!pts.length) throw new Error('no frequency data');
  const lastT = pts.at(-1)[0];
  if (hours) {
    // πολλές ώρες: ανά λεπτό ελάχιστο/μέγιστο, και η μεγαλύτερη απόκλιση από τα 50 Hz
    const m = new Map();
    for (const [t, v] of pts) { const k = Math.floor(t / 60e3) * 60e3, o = m.get(k) || m.set(k, [v, v]).get(k); o[0] = Math.min(o[0], v); o[1] = Math.max(o[1], v); }
    const minutes = [...m].sort((a, b) => a[0] - b[0]).map(([t, [lo, hi]]) => [t, Math.round(lo * 1000) / 1000, Math.round(hi * 1000) / 1000]);
    const sw = pts.reduce((a, p) => Math.abs(p[1] - 50) > Math.abs(a[1] - 50) ? p : a, pts[0]);
    return { updated: Date.now(), t: lastT, hours, minutes, swing: { t: sw[0], f: sw[1] }, now: pts.at(-1)[1], source: 'Energy-Charts (Fraunhofer ISE), CC BY 4.0' };
  }
  const win = pts.filter(p => p[0] > lastT - 30 * 60e3), vals = win.map(p => p[1]);
  const series = [];
  for (let i = 0; i < win.length; i += 5) series.push([win[i][0], Math.round(win[i][1] * 1000) / 1000]);
  return {
    updated: Date.now(), t: lastT, delayS: Math.round((Date.now() - lastT) / 1000),
    now: Math.round(pts.at(-1)[1] * 1000) / 1000,
    min: Math.min(...vals), max: Math.max(...vals), avg: Math.round(vals.reduce((a, b) => a + b, 0) / vals.length * 1000) / 1000,
    series, last: pts.slice(-120).map(p => [p[0], Math.round(p[1] * 1000) / 1000]),
    source: 'Energy-Charts (Fraunhofer ISE), CC BY 4.0',
  };
}

// ?h=12 → τελευταίες 12 ώρες ανά λεπτό (cache 5 λεπτά)· χωρίς h → 30 λεπτά ανά 5 δευτ. (cache 60 δευτ.)
// Όταν το Energy-Charts δεν απαντά, ξαναδοκιμάζει μετά από 2 λεπτά, ώστε κάθε επισκέπτης να μην κρατά τη λειτουργία της Vercel ανοιχτή
const memos = {}, inflights = {}, failed = {}, RETRY = 120e3;
export default async function handler(req, res) {
  const h = Math.max(0, Math.min(48, parseInt((req.query && req.query.h) || '0', 10) || 0)), ttl = h ? 300 : CACHE_S, key = String(h);
  try {
    if (!memos[key] || Date.now() - memos[key].at > ttl * 1000) {
      if (Date.now() - (failed[key] || 0) < RETRY) throw new Error('no frequency data');
      inflights[key] ||= build(h).then(d => (memos[key] = { at: Date.now(), d }), e => { failed[key] = Date.now(); throw e; }).finally(() => (inflights[key] = null));
      await inflights[key];
    }
    res.setHeader('Cache-Control', `public, s-maxage=${ttl}, stale-while-revalidate=600`);
    res.status(200).json(memos[key].d);
  } catch (e) {
    console.error(e);
    if (memos[key]) { res.setHeader('Cache-Control', 'public, s-maxage=30'); return res.status(200).json(memos[key].d); }
    res.status(502).json({ error: String(e.message || e) });
  }
}
