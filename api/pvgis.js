// Vercel Serverless Function  →  /api/pvgis
//
// Proxy για το PVGIS (JRC, Ευρωπαϊκή Επιτροπή). Το PVGIS δεν επιτρέπει κλήσεις απευθείας από browser (CORS),
// γι' αυτό η σελίδα ρωτάει εδώ. Δεν χρειάζεται κλειδί. Τα αποτελέσματα είναι μέσοι όροι ετών, άρα κρατιούνται 7 ημέρες.
//
//   /api/pvgis?lat=37.93&lon=23.63&peakpower=5&loss=14&angle=30&aspect=0
//   /api/pvgis?lat=37.93&lon=23.63&peakpower=5&loss=14&optimal=1        (βέλτιστη κλίση και προσανατολισμός)
//   aspect: 0 = Νότος, -90 = Ανατολή, 90 = Δύση, 180 = Βορράς  (σύμβαση PVGIS)

const BASE = 'https://re.jrc.ec.europa.eu/api/v5_3/PVcalc';

const num = (v, min, max, def) => {
  const n = parseFloat(v);
  if (!Number.isFinite(n)) return def;
  return Math.min(max, Math.max(min, n));
};

export default async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Method not allowed' }); }
  const q = req.query || {};
  const lat = num(q.lat, -60, 70, null), lon = num(q.lon, -180, 180, null);
  if (lat === null || lon === null) return res.status(400).json({ error: 'lat and lon are required' });

  const p = new URLSearchParams({
    lat: lat.toFixed(4),
    lon: lon.toFixed(4),
    peakpower: String(num(q.peakpower, 0.1, 1000, 1)),
    loss: String(num(q.loss, 0, 50, 14)),
    mountingplace: q.mountingplace === 'building' ? 'building' : 'free',
    pvtechchoice: 'crystSi',
    usehorizon: q.usehorizon === '0' ? '0' : '1',
    outputformat: 'json'
  });
  if (q.optimal === '1') p.set('optimalangles', '1');
  else { p.set('angle', String(num(q.angle, 0, 90, 30))); p.set('aspect', String(num(q.aspect, -180, 180, 0))); }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    const r = await fetch(BASE + '?' + p.toString(), { signal: ctrl.signal, headers: { 'User-Agent': 'apolloproject.tech' } });
    const text = await r.text();
    let json = null;
    try { json = JSON.parse(text); } catch (e) { /* PVGIS answers errors as text/JSON */ }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (!r.ok || !json || !json.outputs) {
      // Σε διακοπή συντήρησης το JRC απαντά με σελίδα HTML αντί για JSON
      if (/^\s*</.test(text)) return res.status(503).send(JSON.stringify({ error: 'PVGIS is temporarily unavailable' }));
      const msg = (json && json.message) || text.slice(0, 300);
      return res.status(r.status === 200 ? 502 : r.status).send(JSON.stringify({ error: 'PVGIS: ' + msg }));
    }
    const fx = json.outputs.totals.fixed || {};
    const mount = (json.inputs && json.inputs.mounting_system && json.inputs.mounting_system.fixed) || {};
    const out = {
      success: true,
      location: json.inputs && json.inputs.location,
      radiation_db: json.inputs && json.inputs.meteo_data && json.inputs.meteo_data.radiation_db,
      years: json.inputs && json.inputs.meteo_data ? [json.inputs.meteo_data.year_min, json.inputs.meteo_data.year_max] : null,
      angle: mount.slope && mount.slope.value, angle_optimal: !!(mount.slope && mount.slope.optimal),
      aspect: mount.azimuth && mount.azimuth.value, aspect_optimal: !!(mount.azimuth && mount.azimuth.optimal),
      totals: { E_y: fx.E_y, E_d: fx.E_d, H_y: fx['H(i)_y'], SD_y: fx.SD_y, l_aoi: fx.l_aoi, l_spec: fx.l_spec, l_tg: fx.l_tg, l_total: fx.l_total },
      monthly: (json.outputs.monthly.fixed || []).map((m) => ({ month: m.month, E_m: m.E_m, E_d: m.E_d, H_m: m['H(i)_m'], SD_m: m.SD_m }))
    };
    res.setHeader('Cache-Control', 'public, s-maxage=604800, stale-while-revalidate=86400');
    return res.status(200).send(JSON.stringify(out));
  } catch (err) {
    return res.status(502).json({ error: err.name === 'AbortError' ? 'PVGIS did not answer in time' : 'PVGIS request failed' });
  } finally {
    clearTimeout(timer);
  }
}
