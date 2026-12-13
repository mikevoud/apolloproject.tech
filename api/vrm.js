// Vercel Serverless Function  →  /api/vrm
//
// Env vars (Vercel → Project → Settings → Environment Variables), then redeploy:
//   VRM_TOKEN            your VRM access token
//   VRM_INSTALLATION_ID  your installation id
//
//   /api/vrm?type=live   current values, already translated to the names the page expects
//   /api/vrm?type=stats  last 7 days totals (kWh) + peak solar power
//   /api/vrm?type=savings  kWh by month (this year) and by day (30 days) per flow + daily SOC min/max (apollo_savings.html)
//   /api/vrm?type=diag   RAW list of every value your system reports (use it to check/adjust the mapping)
//   /api/vrm?type=raw    RAW answer of VRM "stats?type=live_feed"

const BASE = 'https://vrmapi.victronenergy.com/v2/installations/';

async function vrm(path, token, id, timeoutMs) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs || 8000);
  try {
    const r = await fetch(BASE + encodeURIComponent(id) + path, {
      headers: { 'X-Authorization': 'Token ' + token },
      signal: ctrl.signal
    });
    const text = await r.text();
    let json = null;
    try { json = JSON.parse(text); } catch (e) { /* not JSON */ }
    return { ok: r.ok, status: r.status, json, text };
  } catch (e) {
    return { ok: false, status: e.name === 'AbortError' ? 504 : 502, json: null, text: String(e.message || e) };
  } finally {
    clearTimeout(timer);
  }
}

const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const sum = (arr) => arr.reduce((a, b) => a + b, 0);

// Pick values out of the "diagnostics" list by dbus path (stable) or description (fallback)
function normalizeLive(records) {
  const list = Array.isArray(records) ? records : [];
  const val = (r) => num(r.rawValue !== undefined ? r.rawValue : r.value);
  const by = (fn) => list.filter(fn).map(val).filter((v) => v !== null);
  const path = (r) => String(r.dbusPath || '');
  const svc = (r) => String(r.dbusServiceType || '');
  const desc = (r) => String(r.description || r.dataAttributeName || '');

  const first = (arr) => (arr.length ? arr[0] : null);

  const soc = first(by((r) => svc(r) === 'battery' && path(r) === '/Soc')) ??
              first(by((r) => /state of charge/i.test(desc(r))));
  const bv  = first(by((r) => svc(r) === 'battery' && path(r) === '/Dc/0/Voltage')) ??
              first(by((r) => /^battery voltage$/i.test(desc(r))));
  const bc  = first(by((r) => svc(r) === 'battery' && path(r) === '/Dc/0/Current')) ??
              first(by((r) => /^battery current$/i.test(desc(r))));
  const bt  = first(by((r) => svc(r) === 'battery' && path(r) === '/Dc/0/Temperature')) ??
              first(by((r) => /battery temperature/i.test(desc(r))));

  // all MPPT chargers added together
  const pv = by((r) => svc(r) === 'solarcharger' && path(r) === '/Yield/Power');
  const pvFallback = by((r) => /^pv power$/i.test(desc(r)));
  const yieldToday = by((r) => svc(r) === 'solarcharger' && path(r) === '/History/Daily/0/Yield');
  const yieldFallback = by((r) => /^yield today$/i.test(desc(r)));

  // /Ac/Consumption/Lx = total house load. /Ac/ConsumptionOnOutput + OnInput are the same load split in two,
  // so they are used only when the total is missing (adding both double-counted the load).
  const acTotal = by((r) => /^\/Ac\/Consumption\/L\d\/Power$/.test(path(r)));
  const acSplit = by((r) => /^\/Ac\/ConsumptionOn(Output|Input)\/L\d\/Power$/.test(path(r)));
  const acCons = acTotal.length ? acTotal : acSplit;
  const acConsFallback = by((r) => /^ac consumption/i.test(desc(r)));
  const grid = by((r) => /^\/Ac\/Grid\/L\d\/Power$/.test(path(r)));

  const solar = pv.length ? sum(pv) : (pvFallback.length ? sum(pvFallback) : null);
  const yt = yieldToday.length ? sum(yieldToday) : (yieldFallback.length ? sum(yieldFallback) : null);
  const cons = acCons.length ? sum(acCons) : (acConsFallback.length ? sum(acConsFallback) : null);

  const out = {};
  if (soc !== null) out.soc = soc;
  if (bv !== null) out.battery_voltage = bv;
  if (bc !== null) out.battery_current = bc;
  if (bt !== null) out.temperature = bt;
  if (solar !== null) out.solar_power = solar;
  if (yt !== null) out.total_solar_yield = Math.round(yt * 100) / 100;
  if (cons !== null) out.consumption = cons;
  out.grid_power = grid.length ? sum(grid) : 0;

  // EEL v6-pro (JK BMS): cell voltages, ΔV and extra battery details, matched by VRM attribute code
  const code = (c) => first(list.filter((r) => r.code === c).map(val).filter((v) => v !== null));
  const codeStr = (c) => { const r = list.find((x) => x.code === c); return r ? String(r.formattedValue ?? r.rawValue ?? '') || null : null; };
  const cmin = code('mcV'), cmax = code('McV');
  if (cmin !== null) out.cell_min = cmin;
  if (cmax !== null) out.cell_max = cmax;
  if (cmin !== null && cmax !== null) out.cell_delta_mv = Math.round((cmax - cmin) * 1000);
  const cminId = codeStr('mcVCId'), cmaxId = codeStr('McVCId');
  if (cminId) out.cell_min_id = cminId;
  if (cmaxId) out.cell_max_id = cmaxId;
  const extra = { battery_power: 'bp', battery_capacity: 'ca', consumed_ah: 'CE', time_to_go: 'TTG', charge_cycles: 'H4',
                  cell_temp_min: 'mcT', cell_temp_max: 'McT', cells: 'NrC',
                  hist_charged_kwh: 'H22', hist_discharged_kwh: 'H21', hist_deepest_ah: 'H1', hist_full_discharges: 'H5',
                  hist_cell_min: 'liH1', hist_cell_max: 'liH2', hist_vmin: 'H7', hist_vmax: 'H8' };
  Object.keys(extra).forEach((k) => { const v = code(extra[k]); if (v !== null) out[k] = v; });
  const bal = codeStr('B'); if (bal) out.balancing = bal;

  // Μετρητής δικτύου Carlo Gavazzi EM540 (υπηρεσία "grid"): τάση/ρεύμα ανά φάση, συχνότητα, ενέργεια
  const gp = (re) => list.filter((r) => svc(r) === 'grid' && re.test(path(r))).sort((a, b) => path(a) < path(b) ? -1 : 1).map(val).filter((v) => v !== null);
  const gv = gp(/^\/Ac\/L\d\/Voltage$/), gc = gp(/^\/Ac\/L\d\/Current$/), gpw = gp(/^\/Ac\/L\d\/Power$/);
  if (gv.length) out.grid_voltage = gv.map((v) => Math.round(v * 10) / 10);
  if (gc.length) out.grid_current = gc.map((v) => Math.round(v * 100) / 100);
  if (gpw.length) out.grid_phase_power = gpw.map((v) => Math.round(v));
  const gf = first(gp(/^\/Ac\/(L\d\/)?Frequency$/)); if (gf !== null) out.grid_freq = Math.round(gf * 100) / 100;
  const gin = first(gp(/^\/Ac\/Energy\/Forward$/)), gout = first(gp(/^\/Ac\/Energy\/Reverse$/));
  if (gin !== null) out.grid_import_kwh = Math.round(gin * 10) / 10;
  if (gout !== null) out.grid_export_kwh = Math.round(gout * 10) / 10;
  const acin = first(by((r) => svc(r) === 'vebus' && path(r) === '/Ac/ActiveIn/L1/V')); if (acin !== null) out.acin_voltage = acin;
  return out;
}

// Fallback: the simple live_feed answer (series of [timestamp, value]) -> flat values
function normalizeLiveFeed(json) {
  const rec = (json && json.records) || {};
  const tot = (json && json.totals) || {};
  const last = (arr) => (Array.isArray(arr) && arr.length ? num(arr[arr.length - 1][1]) : null);
  const out = {};
  const bv = last(rec.bv); if (bv !== null) out.battery_voltage = bv;
  const pdc = last(rec.Pdc); if (pdc !== null) out.solar_power = pdc;
  const ty = num(tot.total_solar_yield); if (ty !== null) out.total_solar_yield = Math.round(ty * 100) / 100;
  out.grid_power = 0;
  return out;
}

// find the first [[ts, value, ...], ...] list inside an arbitrary JSON structure
function findSeries(node) {
  if (Array.isArray(node) && node.length && Array.isArray(node[0])) return node;
  if (node && typeof node === 'object') {
    for (const k of Object.keys(node)) {
      const r = findSeries(node[k]);
      if (r) return r;
    }
  }
  return null;
}

// Temperatures of the three named sensors. Matched by the custom name given in VRM
// ("T/S Left 150/45", "T/S Right 150/45", "T/S Multiplus 6k5"). Custom names win over product names,
// so the MultiPlus-II inverter itself ("Flying Dutchman") is never picked by mistake.
const TEMP_TARGETS = [
  { key: 'temp_left',  re: /left\s*150\/45/i },
  { key: 'temp_right', re: /right\s*150\/45/i },
  { key: 'temp_multi', re: /multi\s*plus(-?ii)?\s*6k5/i }
];

function pickTemps(list, overview) {
  const records = Array.isArray(list) ? list : [];
  const devices = (overview && overview.records && Array.isArray(overview.records.devices)) ? overview.records.devices : [];
  const values = {}, info = {};

  TEMP_TARGETS.forEach(function (t) {
    // 1) device by its VRM name (custom name, then product name)
    const dev = devices.find(function (d) { return t.re.test(String(d.customName || d.name || '')); }) ||
                devices.find(function (d) { return t.re.test(String(d.productName || '')); });
    let cands = [];
    if (dev && dev.instance !== undefined) {
      cands = records.filter(function (r) { return String(r.instance) === String(dev.instance); });
    }
    // 2) fallback: diagnostics rows that carry the device name themselves
    if (!cands.length) {
      cands = records.filter(function (r) { return t.re.test(String(r.Device || r.deviceName || r.customName || '')); });
    }
    // only real readings: never alarm paths (/Alarms/...) or text values like "Ok"
    const temps = cands.filter(function (r) {
      const p = String(r.dbusPath || '');
      if (/^\/Alarms\//.test(p)) return false;
      if (num(r.rawValue !== undefined ? r.rawValue : r.value) === null) return false;
      return /Temperature$/.test(p) || /temp/i.test(String(r.description || r.dataAttributeName || ''));
    });
    if (!temps.length) return;
    const score = function (r) {
      const d = String(r.description || r.dataAttributeName || '');
      let sc = 0;
      if (/internal|charger|inverter|multi|device|heatsink|transformer|power stage/i.test(d)) sc += 3;
      if (/^\/Temperature$/.test(String(r.dbusPath || ''))) sc += 2;
      if (/battery/i.test(d)) sc -= 1;
      return sc;
    };
    temps.sort(function (a, b) { return score(b) - score(a); });
    const best = temps[0];
    const v = num(best.rawValue !== undefined ? best.rawValue : best.value);
    if (v === null) return;
    values[t.key] = Math.round(v * 10) / 10;
    info[t.key] = { device: dev ? (dev.customName || dev.name) : null, instance: best.instance, attribute: best.description || best.dataAttributeName, path: best.dbusPath || null };
  });
  return { values: values, info: info, devices: devices.map(function (d) { return { name: d.customName || d.name, product: d.productName, instance: d.instance }; }) };
}

export default async function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'Method not allowed' }); }

  const token = process.env.VRM_TOKEN;
  const id = process.env.VRM_INSTALLATION_ID;
  if (!token || !id) return res.status(500).json({ error: 'Server is not configured (missing environment variables)' });

  const type = req.query.type;
  const send = (code, body, cache) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    if (cache) res.setHeader('Cache-Control', 's-maxage=10, stale-while-revalidate=20');
    return res.status(code).send(typeof body === 'string' ? body : JSON.stringify(body));
  };

  try {
    if (type === 'diag') {
      const r = await vrm('/diagnostics?count=1000', token, id);
      return send(r.status, r.text, false);
    }
    if (type === 'raw') {
      const r = await vrm('/stats?type=live_feed', token, id);
      return send(r.status, r.text, false);
    }
    if (type === 'live') {
      const pair = await Promise.all([vrm('/diagnostics?count=1000', token, id, 8000), vrm('/system-overview', token, id, 6000)]);
      const r = pair[0], overview = pair[1];
      let records = r.ok && r.json ? normalizeLive(r.json.records) : {};
      if (Object.keys(records).length > 1) {
        const tp = pickTemps(r.json.records, overview.json);
        Object.assign(records, tp.values);
        return send(200, { success: true, source: 'diagnostics', records: records, found: Object.keys(records), temps: tp.info }, true);
      }
      // diagnostics failed / empty -> fall back to the simpler live_feed
      const f = await vrm('/stats?type=live_feed', token, id, 6000);
      if (f.ok && f.json) {
        records = Object.assign(normalizeLiveFeed(f.json), records);
        return send(200, { success: true, source: 'live_feed', diagStatus: r.status, diagNote: r.ok ? 'no matching values' : r.text.slice(0, 200), records: records, found: Object.keys(records) }, true);
      }
      return send(502, { success: false, error: 'VRM did not answer', diagnostics: { status: r.status, note: r.text.slice(0, 200) }, live_feed: { status: f.status, note: f.text.slice(0, 200) } }, false);
    }
    if (type === 'stats') {
      const end = Math.floor(Date.now() / 1000);
      const start = end - 7 * 24 * 60 * 60;
      const q = '&start=' + start + '&end=' + end;
      const [kwh, venus] = await Promise.all([
        vrm('/stats?type=kwh&interval=days' + q, token, id),
        vrm('/stats?type=venus&interval=hours' + q, token, id)
      ]);
      if (!kwh.ok || !kwh.json) return send(kwh.status || 502, { success: false, error: 'VRM kwh stats failed', status: kwh.status }, false);
      const rec = kwh.json.records || {};
      const total = (code) => (Array.isArray(rec[code]) ? sum(rec[code].map((p) => num(p[1]) || 0)) : 0);
      // Pc = PV→consumers, Pb = PV→battery, Pg = PV→grid, Bc = battery→consumers, Gc = grid→consumers
      const solar = total('Pc') + total('Pb') + total('Pg');
      const consumption = total('Pc') + total('Bc') + total('Gc');
      let peak = 0;
      const pdc = venus.json && venus.json.records && venus.json.records.Pdc;
      if (Array.isArray(pdc)) peak = Math.max(0, ...pdc.map((p) => num(p[1]) || 0));
      // per-day split of consumption by source: solar direct (Pc), battery (Bc), grid (Gc)
      const dayMap = {};
      [['Pc', 'solar'], ['Bc', 'battery'], ['Gc', 'grid']].forEach(function (pair) {
        (Array.isArray(rec[pair[0]]) ? rec[pair[0]] : []).forEach(function (pt) {
          const ts = pt[0];
          dayMap[ts] = dayMap[ts] || { ts: ts, solar: 0, battery: 0, grid: 0 };
          dayMap[ts][pair[1]] = Math.round((num(pt[1]) || 0) * 100) / 100;
        });
      });
      const daily = Object.keys(dayMap).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return dayMap[k]; });
      return send(200, { success: true, records: {
        daily: daily,
        total_consumption_7d: Math.round(consumption * 10) / 10,
        total_solar_yield_7d: Math.round(solar * 10) / 10,
        peak_solar_power: Math.round(peak)
      } }, true);
    }
    if (type === 'day') {
      // last 24 h, 15-minute points: every series VRM returns (used for the 24 h chart)
      const end = Math.floor(Date.now() / 1000), start = end - 24 * 3600;
      const r = await vrm('/stats?type=venus&interval=15mins&start=' + start + '&end=' + end, token, id, 12000);
      if (!r.ok || !r.json) return send(r.status || 502, { success: false, error: 'VRM venus stats failed', status: r.status }, false);
      const rec = r.json.records || {};
      const out = {};
      // Pdc = solar W, consumption = house W, bs = battery SOC %, from_to_grid = grid W
      ['Pdc', 'consumption', 'bs', 'from_to_grid'].forEach(function (k) {
        if (Array.isArray(rec[k])) out[k] = rec[k].map(function (p) { return [p[0], num(p[1]) === null ? null : Math.round(num(p[1]) * 10) / 10]; });
      });
      return send(200, { success: true, records: out }, true);
    }
    if (type === 'energy') {
      // VRM returns nothing for long ranges, so the current year is asked month by month (in parallel).
      // All-time solar = the MPPTs' lifetime "User yield" (/Yield/User) from diagnostics.
      const now = new Date(), y = now.getUTCFullYear(), mNow = now.getUTCMonth();
      const ranges = [];
      for (let mo = 0; mo <= mNow; mo++) {
        const s0 = Date.UTC(y, mo, 1) / 1000, e0 = Math.min(Date.UTC(y, mo + 1, 1) / 1000, Math.floor(Date.now() / 1000));
        ranges.push([s0, e0]);
      }
      const [diag, ...parts] = await Promise.all([vrm('/diagnostics?count=1000', token, id, 9000)].concat(ranges.map(function (rg) {
        return vrm('/stats?type=kwh&interval=days&start=' + rg[0] + '&end=' + rg[1], token, id, 12000);
      })));
      const solarOf = function (r) {
        const rec = (r && r.json && r.json.records) || {};
        let t = 0;
        ['Pc', 'Pb', 'Pg'].forEach(function (c) { (Array.isArray(rec[c]) ? rec[c] : []).forEach(function (p) { t += num(p[1]) || 0; }); });
        return t;
      };
      const months = parts.map(function (r, i) { return { ts: ranges[i][0] * 1000, solar: Math.round(solarOf(r) * 100) / 100, ok: !!(r && r.ok) }; });
      const list = (diag.json && Array.isArray(diag.json.records)) ? diag.json.records : [];
      const yu = list.filter(function (r) { return r.code === 'YU' || String(r.dbusPath || '') === '/Yield/User'; })
                     .map(function (r) { return num(r.rawValue !== undefined ? r.rawValue : r.value); }).filter(function (v) { return v !== null; });
      const r2 = function (v) { return Math.round(v * 10) / 10; };
      const year = sum(months.map(function (x) { return x.solar; }));
      const first = months.find(function (x) { return x.solar > 0; });
      if (req.query.debug) return send(200, { months: months, yu: yu }, false);
      return send(200, { success: true, records: {
        month: r2(months.length ? months[months.length - 1].solar : 0),
        year: r2(year),
        total: r2(yu.length ? Math.max(sum(yu), year) : year),
        since: first ? first.ts : null,
        months: months
      } }, true);
    }
    if (type === 'savings') {
      // για το dashboard «Τι κερδίζει το σύστημά μου» (apollo_savings.html):
      // kWh ανά μήνα του τρέχοντος έτους και ανά ημέρα των τελευταίων 30 ημερών, χωρισμένα σε
      // Pc ήλιος→σπίτι, Pb ήλιος→μπαταρία, Bc μπαταρία→σπίτι, Gc δίκτυο→σπίτι, Gb δίκτυο→μπαταρία
      // και ελάχιστο/μέγιστο SOC ανά ημέρα για τις τελευταίες 7 ημέρες.
      const nowS = Math.floor(Date.now() / 1000), now = new Date(), y = now.getUTCFullYear(), mNow = now.getUTCMonth();
      const ranges = [];
      for (let mo = 0; mo <= mNow; mo++) ranges.push([Date.UTC(y, mo, 1) / 1000, Math.min(Date.UTC(y, mo + 1, 1) / 1000, nowS)]);
      const CODES = ['Pc', 'Pb', 'Pg', 'Bc', 'Gc', 'Gb'];
      const jobs = ranges.map(function (rg) { return vrm('/stats?type=kwh&interval=days&start=' + rg[0] + '&end=' + rg[1], token, id, 12000); });
      jobs.push(vrm('/stats?type=kwh&interval=days&start=' + (nowS - 30 * 86400) + '&end=' + nowS, token, id, 12000));
      jobs.push(vrm('/stats?type=venus&interval=hours&start=' + (nowS - 7 * 86400) + '&end=' + nowS, token, id, 12000));
      const got = await Promise.all(jobs);
      const venus = got.pop(), last30 = got.pop();
      const tot = function (r) {
        const rec = (r && r.json && r.json.records) || {}, o = {};
        CODES.forEach(function (c) { o[c] = Math.round(sum((Array.isArray(rec[c]) ? rec[c] : []).map(function (p) { return num(p[1]) || 0; })) * 100) / 100; });
        return o;
      };
      const months = got.map(function (r, i) { return Object.assign({ ts: ranges[i][0] * 1000, ok: !!(r && r.ok) }, tot(r)); });
      const dmap = {}, rec30 = (last30.json && last30.json.records) || {};
      CODES.forEach(function (c) {
        (Array.isArray(rec30[c]) ? rec30[c] : []).forEach(function (p) {
          const d = dmap[p[0]] || (dmap[p[0]] = { ts: p[0] });
          d[c] = Math.round((num(p[1]) || 0) * 100) / 100;
        });
      });
      const days = Object.keys(dmap).map(Number).sort(function (a, b) { return a - b; }).map(function (k) { return dmap[k]; });
      const smap = {}, bs = venus.json && venus.json.records && venus.json.records.bs;
      (Array.isArray(bs) ? bs : []).forEach(function (p) {
        const v = num(p[1]); if (v === null) return;
        const key = new Date(p[0] > 1e12 ? p[0] : p[0] * 1000).toISOString().slice(0, 10);
        const d = smap[key] || (smap[key] = { day: key, min: v, max: v });
        d.min = Math.min(d.min, v); d.max = Math.max(d.max, v);
      });
      if (!months.some(function (m) { return m.ok; }) && !last30.ok) return send(502, { success: false, error: 'VRM kwh stats failed' }, false);
      return send(200, { success: true, records: { months: months, days: days, soc: Object.keys(smap).sort().map(function (k) { return smap[k]; }) } }, true);
    }
    if (type === 'temps') {
      const pair = await Promise.all([vrm('/diagnostics?count=1000', token, id, 8000), vrm('/system-overview', token, id, 6000)]);
      const list = (pair[0].json && Array.isArray(pair[0].json.records)) ? pair[0].json.records : [];
      const tp = pickTemps(list, pair[1].json);
      const all = list.filter(function (r) { return /temp/i.test(String(r.description || '')) || /Temperature$/.test(String(r.dbusPath || '')); })
        .map(function (r) { return { instance: r.instance, device: r.Device || null, description: r.description, path: r.dbusPath || null, value: r.formattedValue || r.rawValue }; });
      return send(200, { picked: tp.values, how: tp.info, devices: tp.devices, all_temperature_attributes: all }, false);
    }
    if (type === 'stages') {
      // share of time in each charge stage (Bulk / Absorption / Float) over the last 24 h
      const d = await vrm('/diagnostics?count=1000', token, id, 8000);
      const list = (d.json && Array.isArray(d.json.records)) ? d.json.records : [];
      const inst = Array.from(new Set(list
        .filter(function (r) { return r.code === 'ScS' || (r.dbusServiceType === 'solarcharger' && r.dbusPath === '/State'); })
        .map(function (r) { return r.instance; })
        .filter(function (x) { return x !== undefined && x !== null; })));
      if (!inst.length) return send(200, { success: false, error: 'No solar charger found in diagnostics', diagStatus: d.status }, false);

      const end = Math.floor(Date.now() / 1000);
      const start = end - 24 * 60 * 60;
      const graphs = await Promise.all(inst.map(function (i) {
        return vrm('/widgets/Graph?attributeIds%5B%5D=85&instance=' + encodeURIComponent(i) + '&start=' + start + '&end=' + end, token, id, 8000);
      }));

      const hours = { bulk: 0, absorption: 0, float: 0, other: 0 };
      let samples = 0, sample = null;
      graphs.forEach(function (g) {
        if (!g.ok || !g.json) return;
        const data = g.json.records && g.json.records.data;
        const series = findSeries(data && data['85'] !== undefined ? data['85'] : data);
        if (!series || series.length < 2) return;
        if (!sample) sample = series.slice(0, 3);
        for (let k = 0; k < series.length; k++) {
          const t0 = num(series[k][0]);
          const t1 = k + 1 < series.length ? num(series[k + 1][0]) : end * 1000;
          const v = Math.round(num(series[k][1]));
          if (t0 === null || t1 === null || !Number.isFinite(v)) continue;
          const h = Math.min(Math.max(t1 - t0, 0), 2 * 3600 * 1000) / 3600000; // cap gaps at 2 h
          samples++;
          if (v === 3) hours.bulk += h;
          else if (v === 4) hours.absorption += h;
          else if (v === 5) hours.float += h;
          else if (v === 0 || v === 245 || v === 252) continue;   // off / external control: not charging
          else hours.other += h;                                   // storage, equalize, ...
        }
      });
      const total = hours.bulk + hours.absorption + hours.float + hours.other;
      if (!total) return send(200, { success: false, error: 'No charge-state history returned', samples: samples, sample: sample }, false);
      Object.keys(hours).forEach(function (k) { hours[k] = Math.round(hours[k] * 100) / 100; });
      return send(200, { success: true, records: hours, samples: samples, sample: sample }, true);
    }
    return send(400, { error: 'Use ?type=live, stats, day, energy, savings, stages, temps, diag or raw' }, false);
  } catch (err) {
    return send(502, { error: 'Upstream request to VRM failed' }, false);
  }
};
