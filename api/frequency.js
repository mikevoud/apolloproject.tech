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

async function build() {
  const end = Math.floor(Date.now() / 1000), start = end - 40 * 60;
  const q = `?region=DE-Freiburg&start=${start}&end=${end}`;
  let pts = [];
  for (const u of [URL_V2 + q, URL_V1 + q]) {
    try {
      const r = await fetch(u, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(20e3) });
      if (!r.ok) continue;
      pts = parse(await r.json());
      if (pts.length) break;
    } catch (e) { console.error(u, e.message); }
  }
  if (!pts.length) throw new Error('no frequency data');
  const lastT = pts.at(-1)[0], win = pts.filter(p => p[0] > lastT - 30 * 60e3), vals = win.map(p => p[1]);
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

let memo = null, inflight = null;
export default async function handler(req, res) {
  try {
    if (!memo || Date.now() - memo.at > CACHE_S * 1000) {
      inflight ||= build().then(d => (memo = { at: Date.now(), d })).finally(() => (inflight = null));
      await inflight;
    }
    res.setHeader('Cache-Control', `public, s-maxage=${CACHE_S}, stale-while-revalidate=300`);
    res.status(200).json(memo.d);
  } catch (e) {
    console.error(e);
    if (memo) { res.setHeader('Cache-Control', 'public, s-maxage=30'); return res.status(200).json(memo.d); }
    res.status(502).json({ error: String(e.message || e) });
  }
}
