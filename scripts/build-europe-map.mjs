// Φτιάχνει το public/data/europe-map.json (περιγράμματα χωρών της Ευρώπης σε SVG, κέντρα και όρια)
// από το Natural Earth (world-atlas, 50m). Τρέχει μία φορά:
//   cd /tmp && npm i world-atlas@2 topojson-client d3-geo && node <repo>/scripts/build-europe-map.mjs <repo>/public/data/europe-map.json
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
const require = createRequire(process.cwd() + '/');
const topo = require('world-atlas/countries-50m.json');
const { feature } = require('topojson-client');
const d3 = require('d3-geo');

const ISO = { '008': 'AL', '020': 'AD', '040': 'AT', '112': 'BY', '056': 'BE', '070': 'BA', '100': 'BG', '191': 'HR', '196': 'CY', '203': 'CZ', '208': 'DK', '233': 'EE',
  '246': 'FI', '250': 'FR', '276': 'DE', '300': 'GR', '348': 'HU', '352': 'IS', '372': 'IE', '380': 'IT', '428': 'LV', '440': 'LT', '442': 'LU', '470': 'MT', '498': 'MD',
  '499': 'ME', '528': 'NL', '807': 'MK', '578': 'NO', '616': 'PL', '620': 'PT', '642': 'RO', '688': 'RS', '703': 'SK', '705': 'SI', '724': 'ES', '752': 'SE', '756': 'CH',
  '804': 'UA', '826': 'GB', '792': 'TR', '643': 'RU', '504': 'MA', '012': 'DZ', '788': 'TN', '434': 'LY', '818': 'EG', '268': 'GE', '051': 'AM', '031': 'AZ', '760': 'SY', '368': 'IQ', '364': 'IR', '400': 'JO', '376': 'IL', '422': 'LB', '304': 'GL', '492': 'MC', '674': 'SM', '438': 'LI', '336': 'VA' };
const NAME = { Kosovo: 'XK', 'N. Cyprus': 'CY2', 'Northern Cyprus': 'CY2' };
const W = 760, H = 880;
const fc = feature(topo, topo.objects.countries);
const view = { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[-11, 35], [32, 35], [32, 71.2], [-11, 71.2], [-11, 35]].reverse()] } };
const proj = d3.geoConicConformal().rotate([-12, 0]).parallels([43, 62]).fitExtent([[0, 0], [W, H]], { type: 'MultiPoint', coordinates: [[-10.5, 35.5], [31, 35.5], [31, 71], [-10, 71], [10, 71.2], [10, 35]] });
proj.clipExtent([[-5, -5], [W + 5, H + 5]]);
const path = d3.geoPath(proj).digits(1);
const out = { W, H, countries: {} };
for (const f of fc.features) {
  const id = ISO[f.id] || NAME[f.properties.name];
  if (!id) continue;
  const d = path(f);
  if (!d) continue;
  let c = path.centroid(f), b = path.bounds(f);
  // κέντρα που δεν πέφτουν σωστά (υπερπόντια/νησιά/σχήμα)
  const FIX = { FR: [2.5, 46.6], NO: [9.5, 61.5], SE: [15.5, 62.5], FI: [26, 63], GB: [-1.8, 53], IT: [12.6, 42.8], GR: [22, 39.4], HR: [16.2, 45.3], DK: [9.3, 56.1], PT: [-8.1, 39.6], ES: [-3.6, 40.2], NL: [5.6, 52.2], RU: [36, 58], TR: [33, 39.5] };
  if (FIX[id]) c = proj(FIX[id]);
  if (!c || !isFinite(c[0])) continue;
  // όρια για το ζουμ: κόβουμε υπερπόντια κομμάτια (Γαλλία, Νορβηγία)
  const BOX = { FR: [[-5, 51.2], [9.6, 41.3]], NO: [[4.5, 71.2], [31, 57.9]], ES: [[-9.4, 43.9], [3.4, 36]], PT: [[-9.6, 42.2], [-6.1, 36.9]], IT: [[6.6, 47.1], [18.6, 36.6]], GR: [[19.3, 41.8], [28.3, 34.8]], DK: [[8, 57.8], [12.7, 54.5]] };
  if (BOX[id]) { const a = proj(BOX[id][0]), z = proj(BOX[id][1]); b = [[Math.min(a[0], z[0]), Math.min(a[1], z[1])], [Math.max(a[0], z[0]), Math.max(a[1], z[1])]]; }
  out.countries[id] = { d, c: c.map(v => Math.round(v)), b: b.flat().map(v => Math.round(v)) };
}
// θάλασσες (ετικέτες)
out.seas = [['Ατλαντικός Ωκεανός', -16, 50], ['Βόρεια Θάλασσα', 3.5, 56.5], ['Νορβηγική Θάλασσα', 5, 67], ['Βαλτική', 19.5, 57.5], ['Μεσόγειος', 8, 38.5], ['Αιγαίο', 25, 38.3]]
  .map(([n, lo, la]) => { const p = proj([lo, la]); return { n, x: Math.round(p[0]), y: Math.round(p[1]) }; });
// εξόδεμα συνάρτησης προβολής: για σημεία (lon, lat) → ίδια παράμετροι στο πρόγραμμα περιήγησης
out.proj = { rotate: proj.rotate(), parallels: [43, 62], scale: proj.scale(), translate: proj.translate() };
writeFileSync(process.argv[2], JSON.stringify(out));
console.log(Object.keys(out.countries).length, 'countries', JSON.stringify(out).length, 'bytes');
