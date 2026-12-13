// Vercel Serverless Function  →  /api/shelly?ids=a8032abe41fc,b48a0a1cd978
//
// Κατάσταση (on/off), ισχύς και ενέργεια των Shelly μέσω Shelly Cloud Control API v2.
// Env vars (Vercel → Project → Settings → Environment Variables), μετά redeploy:
//   SHELLY_AUTH_KEY   εφαρμογή Shelly → Settings → User settings → Access and permissions → Authorization cloud key
//   SHELLY_SERVER     ο server που δείχνει μαζί με το κλειδί, π.χ. shelly-123-eu.shelly.cloud
//   SHELLY_IDS        (προαιρετικό) Device IDs χωρισμένα με κόμμα, αν δεν δίνονται στο ?ids=
// Το Shelly Cloud δέχεται 1 κλήση/δευτερόλεπτο: η απάντηση μένει στην cache της Vercel 15 δευτερόλεπτα.

const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };

function parse(dev) {
  const st = (dev && dev.status) || {};
  const out = { id: dev.id, online: dev.online !== false && dev.online !== 0 };
  // Gen2/Gen3: switch:0 (Plug S, 1PM) ή pm1:0 (μόνο μέτρηση)
  const key = Object.keys(st).find((k) => /^switch:\d+$/.test(k)) || Object.keys(st).find((k) => /^pm1:\d+$/.test(k));
  if (key) {
    const s = st[key] || {};
    out.on = typeof s.output === 'boolean' ? s.output : (/^pm1/.test(key) ? true : null);
    out.power = num(s.apower);
    out.voltage = num(s.voltage);
    out.energy_kwh = s.aenergy && num(s.aenergy.total) !== null ? Math.round(num(s.aenergy.total) / 10) / 100 : null;
    out.temp = s.temperature ? num(s.temperature.tC) : null;
  } else if (Array.isArray(st.relays)) {
    // Gen1
    out.on = !!(st.relays[0] && st.relays[0].ison);
    out.power = st.meters && st.meters[0] ? num(st.meters[0].power) : null;
    out.energy_kwh = st.meters && st.meters[0] && num(st.meters[0].total) !== null ? Math.round(num(st.meters[0].total) / 60 / 10) / 100 : null;
  }
  return out;
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const key = process.env.SHELLY_AUTH_KEY;
  const host = String(process.env.SHELLY_SERVER || '').replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  if (!key || !/^[a-z0-9-]+\.shelly\.cloud$/i.test(host)) {
    return res.status(503).send(JSON.stringify({ success: false, configured: false, error: 'Shelly Cloud is not configured' }));
  }
  const ids = Array.from(new Set(String(req.query.ids || process.env.SHELLY_IDS || '').split(',')
    .map((s) => s.trim().toLowerCase()).filter((s) => /^[0-9a-f]{6,20}$/.test(s)))).slice(0, 10);
  if (!ids.length) return res.status(400).send(JSON.stringify({ success: false, configured: true, error: 'No device ids' }));

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch('https://' + host + '/v2/devices/api/get?auth_key=' + encodeURIComponent(key), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: ids, select: ['status'] }), signal: ctrl.signal
    });
    const text = await r.text();
    let json = null; try { json = JSON.parse(text); } catch (e) { /* not JSON */ }
    if (!r.ok || !json) return res.status(502).send(JSON.stringify({ success: false, configured: true, error: 'Shelly Cloud answered ' + r.status }));
    const list = Array.isArray(json) ? json : (Array.isArray(json.data) ? json.data : []);
    res.setHeader('Cache-Control', 's-maxage=15, stale-while-revalidate=30');
    return res.status(200).send(JSON.stringify({ success: true, devices: list.map(parse) }));
  } catch (e) {
    return res.status(502).send(JSON.stringify({ success: false, configured: true, error: 'Shelly Cloud did not answer' }));
  } finally {
    clearTimeout(timer);
  }
}
