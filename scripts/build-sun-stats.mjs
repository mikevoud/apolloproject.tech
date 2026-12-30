// Στατιστικά ηλιοφάνειας ανά μήνα για το src/data/sun-stats.json (στρατηγική «Φ/Β + μπαταρία» στο /providers/).
// node scripts/build-sun-stats.mjs [από] [έως] [μοντέλο]  → τυπώνει JSON· αντικαθιστά τα from, to, months του αρχείου.
import { toDays } from '../lib/greece-sun.js';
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
const [from, to, models] = process.argv.slice(2);
console.log(JSON.stringify(await stats({ from: from || 2017, to, models: models || 'ecmwf_ifs' })));
