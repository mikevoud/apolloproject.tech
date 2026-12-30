// Έλεγχος του src/data/tariffs.json πριν από commit: node scripts/check-tariffs.mjs
// Σφάλμα = μην ανεβάσεις. Προειδοποίηση = διασταύρωσε με δεύτερη πηγή (μεγάλη μεταβολή ή πρόγραμμα που χάθηκε).
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
const FILE = 'src/data/tariffs.json';
const D = JSON.parse(fs.readFileSync(FILE, 'utf8'));
const err = [], warn = [], ids = new Set();
const CATS = { electricity: ['blue', 'green', 'yellow', 'orange'], gas: ['fixed', 'var'] };
const LIM = { electricity: [0.05, 0.6], gas: [0.02, 0.3] };
const COND = ['ontime', 'card', 'ebill', 'night', 'pack', 'smart', 'student', 'pv'];
const list = (r) => (r == null ? [] : Array.isArray(r) ? r.map((x) => x[1]) : [r]);
for (const k of ['electricity', 'gas']) for (const t of D[k]) {
  const e = (m) => err.push(`${t.id}: ${m}`);
  if (!t.id || ids.has(t.id)) e('id λείπει ή διπλό'); ids.add(t.id);
  if (!t.provider || !t.name) e('λείπει πάροχος/όνομα');
  if (!CATS[k].includes(t.cat)) e('άγνωστη κατηγορία ' + t.cat);
  if (typeof t.fee !== 'number' || t.fee < 0 || t.fee > (t.included ? 250 : 30)) e('πάγιο ' + t.fee);
  if (t.dyn && !(t.dyn.a >= 1 && t.dyn.a <= 1.6 && t.dyn.b >= 0 && t.dyn.b <= 0.2)) e('dyn εκτός ορίων');
  if (t.ok && t.check) e('ok μαζί με check');
  if (t.rate === undefined || t.base === undefined) e('λείπει rate/base (βάλε null)');
  if (k === 'gas' && !['auto', 'central', 'both'].includes(t.heat)) e('heat');
  for (const c of t.cond || []) if (!COND.includes(c)) e('άγνωστο cond ' + c);
  if (t.note && !(t.note.el && t.note.en)) e('note χωρίς el/en');
  if (!!t.formula !== !!t.formulaEn) e('formula χωρίς formulaEn');
  for (const f of ['rate', 'base']) {
    if (Array.isArray(t[f]) && (t[f].at(-1)[0] !== null || !['zone', 'step'].includes(t.mode))) e(f + ': κλίμακες χωρίς τελικό null ή mode');
    for (const p of list(t[f])) if (!(p >= LIM[k][0] && p <= LIM[k][1])) e(`${f} ${p} εκτός ορίων (μήπως με ΦΠΑ ή σε λεπτά;)`);
  }
}
if (!D.changelog?.[0]?.el || !D.changelog[0].en) err.push('changelog χωρίς el/en');
try {
  const old = JSON.parse(execFileSync('git', ['show', 'HEAD:' + FILE], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  for (const k of ['electricity', 'gas']) {
    for (const o of old[k]) {
      const n = D[k].find((x) => x.id === o.id);
      if (!n) { warn.push(`${o.id}: αφαιρέθηκε`); continue; }
      const a = list(o.rate)[0], b = list(n.rate)[0];
      if (a && b && Math.abs(b / a - 1) > 0.25) warn.push(`${o.id}: ${a} → ${b}`);
    }
    if (D[k].length < old[k].length * 0.8) err.push(`${k}: χάθηκαν πάνω από 20% των προγραμμάτων`);
  }
} catch { /* πρώτο commit */ }
warn.forEach((x) => console.log('⚠ ' + x));
err.forEach((x) => console.error('✗ ' + x));
console.log(`${D.electricity.length} ρεύμα, ${D.gas.length} αέριο, ${err.length} σφάλματα, ${warn.length} προειδοποιήσεις`);
process.exit(err.length ? 1 : 0);
