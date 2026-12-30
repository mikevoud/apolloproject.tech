// Ηλιοφάνεια και παραγωγή Φ/Β ανά πόλη για το src/data/sun-stats.json (στρατηγική «Φ/Β + μπαταρία» στο /providers/).
// node scripts/build-sun-stats.mjs [από] [έως] > src/data/sun-stats.json   (θέλει internet· κρατά τις πόλεις και το _doc του αρχείου)
// Ηλιοφάνεια: Open-Meteo Historical Weather, μοντέλο ECMWF IFS, νότια επιφάνεια 30°. Παραγωγή: PVGIS 5.3 (JRC), 1 kWp, 30° νότια, απώλειες 14%.
import { readFileSync } from 'node:fs';
import { toDays } from '../lib/greece-sun.js';
const F = JSON.parse(readFileSync(new URL('../src/data/sun-stats.json', import.meta.url))), [y0 = F.from, y1 = F.to] = process.argv.slice(2).map(Number), wait = ms => new Promise(r => setTimeout(r, ms));
async function get(u) {
  for (let i = 0; ; i++) {
    let e; try { const r = await fetch(u, { signal: AbortSignal.timeout(60e3) }); if (r.ok) return r.json(); e = `${r.status} ${(await r.text()).slice(0, 120)}`; } catch (x) { e = x.message; }
    if (i > 8) throw new Error(e); console.error('ξανά', e); await wait(i < 2 ? 20e3 : 70e3);
  }
}
const mean = l => l.reduce((a, b) => a + b, 0) / l.length, r1 = x => Math.round(x * 10) / 10;
async function city(c) {
  const D = Array.from({ length: 12 }, () => []);
  for (let y = y0; y <= y1; y++) {
    const by = Array.from({ length: 12 }, () => []), j = await get(`https://archive-api.open-meteo.com/v1/archive?latitude=${c.lat}&longitude=${c.lon}&start_date=${y}-01-01&end_date=${y}-12-31&hourly=global_tilted_irradiance&tilt=30&azimuth=0&timezone=Europe%2FAthens&models=ecmwf_ifs`);
    toDays(j.hourly).forEach(x => by[+x.d.slice(5, 7) - 1].push(x.h.reduce((a, b) => a + b, 0))); by.forEach((l, i) => D[i].push(l)); await wait(1500);
  }
  const p = (await get(`https://re.jrc.ec.europa.eu/api/v5_3/PVcalc?lat=${c.lat}&lon=${c.lon}&peakpower=1&loss=14&mountingplace=free&pvtechchoice=crystSi&usehorizon=1&angle=30&aspect=0&outputformat=json`)).outputs;
  return { el: c.el, en: c.en, lat: c.lat, lon: c.lon, year: Math.round(p.totals.fixed.E_y), kwh: p.monthly.fixed.map(m => r1(m.E_m)), months: D.map(ys => {
    const all = ys.flat().sort((a, b) => a - b), k = all[Math.floor(all.length * 0.9)], run = l => { let b = 0, n = 0; for (const x of l) { n = x < k / 2 ? n + 1 : 0; b = Math.max(b, n); } return b; }, n = Math.max(...ys.map(l => l.length));
    return { dark: r1(mean(ys.map(l => l.filter(x => x < k / 4).length))), low: r1(mean(ys.map(l => l.filter(x => x >= k / 4 && x < k / 2).length))), run: r1(mean(ys.map(run))), q: Array.from({ length: n }, (_, i) => Math.round(all[Math.floor((i + 0.5) / n * all.length)] / 10)) };
  }) };
}
const cities = []; for (const c of F.cities) { cities.push(await city(c)); console.error(c.el, cities.at(-1).year); }
console.log(`{\n  "_doc": ${JSON.stringify(F._doc)},\n  "from": ${y0}, "to": ${y1},\n  "cities": [\n${cities.map(c => '    ' + JSON.stringify(c)).join(',\n')}\n  ]\n}`);
