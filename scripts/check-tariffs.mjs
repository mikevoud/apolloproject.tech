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
  if (t.dyn?.win && !(t.dyn.free && t.dyn.win[0] >= 0 && t.dyn.win[1] <= 24 && t.dyn.win[1] - t.dyn.win[0] >= t.dyn.free)) e('dyn.win');
  if (t.night !== undefined && !(t.night >= 0.05 && t.night <= 0.6 && t.nightBase !== undefined)) e('night χωρίς nightBase ή εκτός ορίων');
  if (t.ok !== true || t.check) e('χωρίς ok: κάθε τιμή πρέπει να έχει βρεθεί στη σελίδα ή στα έγγραφα του παρόχου');
  if (t.rate === undefined || t.base === undefined) e('λείπει rate/base (βάλε null)');
  if (k === 'gas' && !['auto', 'central', 'both'].includes(t.heat)) e('heat');
  if (k === 'gas' && ['rate', 'base'].some((f) => t[f] !== null && typeof t[f] !== 'number')) e('στο αέριο το rate/base είναι ένας αριθμός');
  if (t.ttfK !== undefined && !(t.cat === 'var' && t.ttfK >= 0.5 && t.ttfK <= 1.6)) e('ttfK ' + t.ttfK);
  for (const c of t.cond || []) if (!COND.includes(c)) e('άγνωστο cond ' + c);
  if (t.note && !(t.note.el && t.note.en)) e('note χωρίς el/en');
  if (!!t.formula !== !!t.formulaEn) e('formula χωρίς formulaEn');
  for (const f of ['rate', 'base']) {
    if (Array.isArray(t[f]) && (t[f].at(-1)[0] !== null || !['zone', 'step'].includes(t.mode))) e(f + ': κλίμακες χωρίς τελικό null ή mode');
    for (const p of list(t[f])) if (p !== null && !(p >= LIM[k][0] && p <= LIM[k][1])) e(`${f} ${p} εκτός ορίων (μήπως με ΦΠΑ ή σε λεπτά;)`);
  }
}
const RE = D.regulated?.electricity, RG = D.regulated?.gas;
for (const [n, x, lo, hi] of [['ΑΔΜΗΕ', RE?.transmission, 0.003, 0.03], ['ΔΕΔΔΗΕ kVA', RE?.distKva, 2, 15], ['ΔΕΔΔΗΕ', RE?.dist, 0.001, 0.03], ['ΕΤΜΕΑΡ', RE?.etmear, 0, 0.04], ['ΕΦΚ', RE?.efk, 0, 0.01], ['ΦΠΑ', RE?.vat, 0.03, 0.25], ['μεταφορά αερίου', RG?.transmission, 0.0005, 0.01], ['διανομή αερίου', RG?.dist, 0.005, 0.04], ['δυναμικότητα', RG?.capacity, 0.2, 3], ['ΤΑΕ', RG?.tae, 0, 0.005], ['ΕΦΚ αερίου', RG?.efk, 0, 0.01], ['ΦΠΑ αερίου', RG?.vat, 0.03, 0.25]]) if (!(x >= lo && x <= hi)) err.push(`regulated ${n}: ${x}`);
if (!Array.isArray(RE?.yko) || RE.yko.at(-1)[0] !== null) err.push('regulated yko');
const W = D.wholesale, tm = Object.keys(W.ttfHistory || {}).sort();
if (tm.length !== 12 || new Set(tm.map((x) => x.slice(5))).size !== 12 || tm[11] !== W.ttfMonth || W.ttfHistory[tm[11]] !== W.ttf) err.push('ttfHistory: 12 συνεχόμενοι μήνες, ο τελευταίος ίδιος με ttfMonth/ttf');
for (const x of Object.values(W.ttfHistory || {})) if (!(x > 5 && x < 400)) err.push('ttfHistory ' + x + ' €/MWh;');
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
