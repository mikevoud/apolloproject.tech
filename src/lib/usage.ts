/* Αρχείο μετρητή (CSV) στη σελίδα /providers/: ένα για το ρεύμα και ένα για το αέριο, κοινό για όλες τις κατηγορίες μέχρι να καταργηθεί.
   Διαβάζεται και μένει μόνο στη συσκευή του επισκέπτη (localStorage). Κάρτα: src/components/UsageFile.astro
   Αναγωγή: < 45 ημέρες → μήνας κατ' αναλογία ωρών · 45–350 → έτος (όσοι μήνες λείπουν εκτιμώνται) · ≥ 350 → οι πραγματικοί 12 μήνες. */
export type Kind = 'power' | 'gas';
/** Μία ημέρα: k = kWh, c = ώρες που καλύπτει η μέτρηση, h = kWh ανά ώρα (αν υπάρχουν). */
export interface UDay { d: string; k: number; c: number; h?: number[] }
interface File { name: string; days: UDay[]; edit: (number | null)[] | null }
export interface Usage {
  name: string; from: string; to: string; days: number; measured: number; mode: 'short' | 'mid' | 'year'; hourly: boolean;
  /** kWh Ιαν–Δεκ: auto = από το αρχείο, months = με τις αλλαγές του χρήστη. src: m = μετρημένος μήνας, p = μέρος του μήνα, e = εκτίμηση, u = του χρήστη. */
  auto: number[]; months: number[]; src: ('m' | 'p' | 'e' | 'u')[]; total: number; edited: boolean;
  /** Μερίδιο κάθε μήνα σε ώρες μειωμένης χρέωσης και μέσο 24ωρο κάθε μήνα (άθροισμα 1), μόνο με ωριαίες μετρήσεις. */
  night: number[] | null; shape: number[][] | null; byDate: Map<string, number[]> | null;
}
export const MDAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const M3 = 11.5, KEY = 'apollo_usage_v1', DAY = 864e5, sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
/** Ώρες μειωμένης χρέωσης: Νοέ–Μάρ 02–05 και 12–15, Απρ–Οκτ 02–04 και 11–15. */
const isNight = (m: number, h: number) => (m < 3 || m > 9 ? (h >= 2 && h < 5) || (h >= 12 && h < 15) : (h >= 2 && h < 4) || (h >= 11 && h < 15));
const iso = (y: number, m: number, d: number) => { const t = new Date(Date.UTC(y, m - 1, d)); return m >= 1 && m <= 12 && t.getUTCDate() === d && y > 1990 && y < 2100 ? t.toISOString().slice(0, 10) : null; };
const add = (d: string, n: number) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);

/* ---------- ανάγνωση CSV ---------- */
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const MON = ['ιαν|jan', 'φεβ|feb', 'μαρ|mar', 'απρ|apr', 'μαι|may', 'ιουν|jun', 'ιουλ|jul', 'αυγ|aug', 'σεπ|sep', 'οκτ|oct', 'νοε|nov', 'δεκ|dec'].map((x) => new RegExp('^(' + x + ')[a-zα-ω]*\\.?(?:[\\s/-]*(\\d{4}|\\d{2}))?$'));
function split(l: string, sep: string) {
  const o: string[] = []; let c = '', q = false;
  for (const x of l) { if (x === '"') q = !q; else if (x === sep && !q) { o.push(c.trim()); c = ''; } else c += x; }
  o.push(c.trim()); return o;
}
const DRE = /(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})|(\d{1,2})[-/.](\d{1,2})[-/.](\d{4}|\d{2})(?!\d)/;
interface Stamp { d: string; t: number | null } // t = λεπτά από τα μεσάνυχτα
const ATH = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Athens', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
function stamp(c: string, us: boolean): Stamp | null {
  const z = c.match(/^\d{4}-\d\d-\d\dT\d\d:\d\d(:\d\d(\.\d+)?)?Z$/);
  if (z) { const p = Object.fromEntries(ATH.formatToParts(new Date(c)).map((x) => [x.type, x.value])); return { d: `${p.year}-${p.month}-${p.day}`, t: +p.hour * 60 + +p.minute }; }
  const k = c.match(/^(20\d\d)(\d\d)(\d\d)$/), m = k ? null : c.match(DRE);
  const d = k ? iso(+k[1], +k[2], +k[3]) : !m ? null : m[1] ? iso(+m[1], +m[2], +m[3]) : iso(+m[6] < 100 ? 2000 + +m[6] : +m[6], us ? +m[4] : +m[5], us ? +m[5] : +m[4]);
  return d ? { d, t: k ? null : clock(c.replace(m![0], ' ')) } : null;
}
const clock = (s: string) => { const m = s.match(/(?:^|[^\d:])(\d{1,2}):(\d{2})(?::\d{2})?\s*(am|pm|πμ|μμ)?/i); if (!m || +m[1] > 24 || +m[2] > 59) return null; let h = +m[1]; const a = (m[3] || '').toLowerCase(); if (/^(pm|μμ)$/.test(a) && h < 12) h += 12; if (/^(am|πμ)$/.test(a) && h === 12) h = 0; return h * 60 + +m[2]; };
/** null = δεν βρέθηκαν μετρήσεις. */
export function parse(text: string, kind: Kind): UDay[] | null {
  const lines = text.replace(/^\uFEFF/, '').split(/\r\n|\n|\r/).filter((l) => l.trim());
  if (!lines.length) return null;
  const sep = [';', '\t', ','].map((c) => [c, sum(lines.slice(0, 40).map((l) => split(l, c).length - 1))] as const).sort((a, b) => b[1] - a[1])[0][0];
  const rows = lines.map((l) => split(l, sep));
  const comma = rows.some((r) => r.some((c) => /^-?[\d.]*\d,\d+$/.test(c)) && !r.some((c) => /^-?\d+(,\d{3})*\.\d+$/.test(c)));
  const num = (c: string) => { const t = c.replace(/[\s\u00a0]/g, '').replace(/(kwh|wh|kw|m3|m³)$/i, ''); if (!/^[-+]?\d[\d.,]*$/.test(t)) return NaN; return parseFloat(comma ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, '')); };
  const us = rows.some((r) => r.some((c) => { const m = c.match(DRE); return m && m[4] && +m[5] > 12; }));
  const isDate = (c: string) => stamp(c, us) !== null, isMonth = (c: string) => { const p = plain(c), a = c.match(/^(\d{4})[-/](\d{1,2})$/), b = c.match(/^(\d{1,2})[-/](\d{4})$/); if (a && +a[2] <= 12) return { y: +a[1], m: +a[2] }; if (b && +b[1] <= 12) return { y: +b[2], m: +b[1] }; const i = MON.findIndex((r) => r.test(p)); if (i < 0) return null; const y = p.match(MON[i])![2]; return { y: y ? (+y < 100 ? 2000 + +y : +y) : 0, m: i + 1 }; };
  const first = rows.findIndex((r) => r.some((c) => isDate(c) || isMonth(c)) && r.some((c) => !isDate(c) && !isNaN(num(c))));
  if (first < 0) return null;
  const data = rows.slice(first), head = (first ? rows.slice(0, first).reverse().find((r) => r.length >= data[0].length - 1 && r.some((c) => /[a-zα-ω]/i.test(c))) : null)?.map(plain) || [];
  const W = Math.max(...data.slice(0, 50).map((r) => r.length)), sample = data.slice(0, 400);
  const dcol = [...Array(W).keys()].filter((i) => sample.filter((r) => isDate(r[i] || '')).length > sample.length * 0.6);
  const ncol = [...Array(W).keys()].filter((i) => !dcol.includes(i) && sample.filter((r) => !isNaN(num(r[i] || ''))).length > sample.length * 0.5);
  const out = new Map<string, UDay>();
  const day = (d: string) => { let x = out.get(d); if (!x) out.set(d, (x = { d, k: 0, c: 0 })); return x; };
  const done = () => { const a = [...out.values()].sort((x, y) => (x.d < y.d ? -1 : 1)); return a.length && sum(a.map((x) => x.k)) > 0 ? a : null; };

  // Μία ημέρα ανά γραμμή, 24 ή 96 στήλες
  const after = ncol.filter((i) => i > dcol[0]); // ό,τι είναι πριν από την ημερομηνία (π.χ. αριθμός παροχής) δεν είναι μέτρηση
  if (dcol.length && after.length >= 23) {
    const q = after.length >= 92 ? 4 : after.length >= 46 ? 2 : 1, cols = after.slice(0, 24 * q);
    const scale = head.some((c) => /(^|[^k])wh\b/.test(c)) ? 0.001 : 1;
    for (const r of data) { const s = stamp(r[dcol[0]] || '', us); if (!s) continue; const x = day(s.d); x.h ||= Array(24).fill(0); cols.forEach((c, i) => { const v = num(r[c] || ''); if (!isNaN(v)) { x.h![Math.floor(i / q)] += Math.max(0, v) * scale; x.k += Math.max(0, v) * scale; } }); x.c = 24; }
    return done();
  }
  // Στήλη ώρας χωρίς «:» (1–24) και στήλη με τις kWh
  const hcol = ncol.length > 1 ? ncol.find((i) => /^(ωρα|hour|hr)(?![a-zα-ω])/.test(head[i] || '') || (!head.length && i === ncol[0] && sample.every((r) => /^\d{1,2}$/.test(r[i] || '') && +r[i] <= 24))) : undefined;
  const val = ncol.filter((i) => i !== hcol);
  const score = (i: number) => { const h = head[i] || ''; return (/kwh|κατανα|ενεργ|import|εισαγ|απορρ|a\+|consum|energy|usage|m3|m³|κυβ/.test(h) ? 3 : 0) + (/kwh/.test(h) ? 1 : 0) - (/παραγ|εξαγ|εγχυ|export|return|a-|production|kvar|αεργ|reactive|€|κοστ|cost|price|τιμη|αριθμ|παροχ|id\b/.test(h) ? 6 : 0) - (/ενδειξ|reading|register/.test(h) ? 1 : 0); };
  const vc = val.sort((a, b) => score(b) - score(a) || a - b)[0];
  if (vc === undefined) return null;
  const vh = head[vc] || '';
  const unit = /m3|m³|κυβ/.test(vh) && kind === 'gas' && !/kwh/.test(vh) ? M3 : /mwh/.test(vh) ? 1000 : /(^|[^kmα-ω])wh\b/.test(vh) ? 0.001 : 1, power = /\bkw\b/.test(vh) && !/kwh/.test(vh);

  if (!dcol.length) { // μηνιαίες γραμμές
    const now = new Date(), mm = data.map((r) => ({ p: r.map(isMonth).find(Boolean), y: r.map((c) => (/^20\d\d$/.test(c) ? +c : 0)).find(Boolean) || 0, v: num(r[vc] || '') })).filter((x) => x.p && !isNaN(x.v));
    for (const { p, y, v } of mm) { const yr = p!.y || y || (p!.m <= now.getUTCMonth() ? now.getUTCFullYear() : now.getUTCFullYear() - 1), n = new Date(Date.UTC(yr, p!.m, 0)).getUTCDate(); for (let i = 1; i <= n; i++) { const x = day(iso(yr, p!.m, i)!); x.k += (Math.max(0, v) * unit) / n; x.c = 24; } }
    return done();
  }
  const rec: { a: number; b: number | null; v: number; t: boolean }[] = []; // a, b = λεπτά (τοπική ώρα)
  for (const r of data) {
    const s = stamp(r[dcol[0]] || '', us), v = num(r[vc] || ''); if (!s || isNaN(v)) continue;
    let t = s.t; if (t === null) { if (hcol !== undefined) t = num(r[hcol]) * 60; else t = r.reduce<number | null>((o, c, i) => o ?? (dcol.includes(i) || i === vc ? null : clock(c)), null); }
    const e = dcol[1] !== undefined ? stamp(r[dcol[1]] || '', us) : null;
    rec.push({ a: Date.parse(s.d) / 6e4 + (t || 0), b: e ? Date.parse(e.d) / 6e4 + (e.t || 0) : null, v: v * unit, t: t !== null });
  }
  if (!rec.length) return null;
  rec.sort((x, y) => x.a - y.a);
  // Περίοδοι «από – έως» (π.χ. λογαριασμοί): μοιράζονται ίσα στις ημέρες
  if (rec.every((x) => x.b !== null && x.b - x.a >= 2 * 1440)) {
    for (const x of rec) { const n = Math.round((x.b! - x.a) / 1440), d0 = new Date(x.a * 6e4).toISOString().slice(0, 10); for (let i = 0; i < n; i++) { const q = day(add(d0, i)); q.k += Math.max(0, x.v) / n; q.c = 24; } }
    return done();
  }
  // Αθροιστικές ενδείξεις μετρητή → διαφορές
  const rise = rec.every((x, i) => !i || x.v >= rec[i - 1].v), cum = rise && rec.length > 2 && rec[0].v !== rec.at(-1)!.v && (/ενδειξ|reading|register|cumul|αθροισ|total/.test(vh) || (rec.length >= 12 && rec[0].v > 0));
  if (cum) {
    for (let i = 1; i < rec.length; i++) spread(rec[i - 1].a, rec[i].a, rec[i].v - rec[i - 1].v, rec[i].t);
    return done();
  }
  if (!rec.some((x) => x.t)) { // μία μέτρηση ανά ημέρα· αραιότερες γραμμές καλύπτουν ως την επόμενη
    for (const x of rec) { const q = day(new Date(x.a * 6e4).toISOString().slice(0, 10)); q.k += Math.max(0, x.v); q.c = 24; }
    return done();
  }
  const gaps = new Map<number, number>(); for (let i = 1; i < rec.length; i++) { const g = rec[i].a - rec[i - 1].a; if (g > 0) gaps.set(g, (gaps.get(g) || 0) + 1); }
  const step = Math.min(1440, [...gaps].sort((a, b) => b[1] - a[1])[0]?.[0] || 60);
  const mins = rec.map((x) => ((x.a % 1440) + 1440) % 1440), hrs = hcol !== undefined ? sample.map((r) => num(r[hcol])) : [];
  const endStamp = sample.some((r) => r.some((c) => /(^|\s)24:00/.test(c))) || (hrs.length > 0 && !hrs.includes(0)) || (step < 1440 && mins[0] === step && mins.at(-1) === 0); // η ώρα δείχνει το τέλος του διαστήματος
  for (const x of rec) { const a = x.a - (endStamp ? step : 0); spread(a, a + step, power ? (x.v * step) / 60 : x.v, step < 1440); }
  return done();

  /** Μοιράζει v kWh στις ώρες του διαστήματος. */
  function spread(a: number, b: number, v: number, hourly: boolean) {
    if (b <= a || b - a > 400 * 1440) return; v = Math.max(0, v); const fine = hourly && b - a <= 120;
    for (let t = a; t < b; ) { const e = Math.min(b, (Math.floor(t / 60) + 1) * 60), x = day(new Date(Math.floor(t / 1440) * 1440 * 6e4).toISOString().slice(0, 10)), k = (v * (e - t)) / (b - a); x.k += k; x.c = Math.min(24, x.c + (e - t) / 60); if (fine) { x.h ||= Array(24).fill(0); x.h[Math.floor((((t % 1440) + 1440) % 1440) / 60)] += k; } t = e; }
  }
}

/* ---------- κατανομή σε 12 μήνες ---------- */
/** w = βάρη Ιαν–Δεκ για τους μήνες που λείπουν (αέριο: προφίλ θέρμανσης· ρεύμα: ίδια κατανάλωση ανά ημέρα). */
export function distribute(f: { name: string; days: UDay[]; edit?: (number | null)[] | null }, w: number[] = MDAYS): Usage {
  const last = f.days.at(-1)!.d, y = last.slice(0, 4), cut = `${+y - 1}${last.slice(4)}`, D = f.days.filter((x) => x.d > cut); // το πολύ ένας χρόνος, ο πιο πρόσφατος
  const K = Array(12).fill(0) as number[], C = Array(12).fill(0) as number[], n = Array(12).fill(0) as number[];
  for (const x of D) { const m = +x.d.slice(5, 7) - 1; K[m] += x.k; C[m] += x.c / 24; }
  D.forEach((x) => { n[+x.d.slice(5, 7) - 1] = new Date(Date.UTC(+x.d.slice(0, 4), +x.d.slice(5, 7), 0)).getUTCDate(); });
  const days = sum(C), T = sum(K), mode = days < 45 ? 'short' : days < 350 ? 'mid' : 'year';
  let base = sum(w.map((x, i) => (x / MDAYS[i]) * C[i])), W = w; if (base < sum(w) * 1e-4) { W = MDAYS; base = days; }
  const src: Usage['src'] = [], auto = W.map((x, i) => {
    const cov = n[i] ? C[i] / n[i] : 0;
    if (cov >= (mode === 'year' ? 0.93 : 0.97)) { src.push('m'); return K[i]; }
    if (mode !== 'short' && cov >= 1 / 3) { src.push('p'); return K[i] / cov; }
    src.push('e'); return (T * x) / base;
  });
  const months = auto.map((x, i) => { const e = f.edit?.[i]; if (e === null || e === undefined) return x; src[i] = 'u'; return e; });
  const H = D.filter((x) => x.h && x.c >= 23 && x.k > 0), hourly = H.length > 0 && H.length >= D.length * 0.5;
  let shape: number[][] | null = null, night: number[] | null = null;
  if (hourly) {
    const add24 = (l: UDay[]) => { const o = Array(24).fill(0) as number[]; l.forEach((x) => x.h!.forEach((v, i) => (o[i] += v))); const s = sum(o); return s ? o.map((v) => v / s) : Array(24).fill(1 / 24); };
    const all = add24(H);
    shape = MDAYS.map((_, m) => { const l = H.filter((x) => +x.d.slice(5, 7) - 1 === m); return l.length >= 5 ? add24(l) : all; });
    night = shape.map((s, m) => sum(s.filter((_, h) => isNight(m, h))));
  }
  return { name: f.name, from: D[0].d, to: last, days, measured: T, mode, hourly, auto, months, src, total: sum(months), edited: src.includes('u'), night, shape, byDate: hourly ? new Map(H.map((x) => [x.d, x.h!])) : null };
}

/* ---------- κοινή κατάσταση σελίδας ---------- */
const S: Record<Kind, File | null> = { power: null, gas: null }, subs = new Set<() => void>();
let gasW = MDAYS;
const emit = () => subs.forEach((f) => f());
const save = () => { try { S.power || S.gas ? localStorage.setItem(KEY, JSON.stringify(S)) : localStorage.removeItem(KEY); } catch { /* ιδιωτική περιήγηση: ισχύει μέχρι να κλείσει η σελίδα */ } };
export const on = (f: () => void) => { subs.add(f); };
/** Προφίλ θέρμανσης της σελίδας, για τους μήνες αερίου που λείπουν (δεν ξαναζωγραφίζει). */
export const setGasWeights = (w: number[]) => { gasW = w; };
export const get = (k: Kind): Usage | null => (S[k] ? distribute(S[k]!, k === 'gas' ? gasW : MDAYS) : null);
export function load(k: Kind, name: string, text: string) {
  const days = parse(text, k); if (!days) return false;
  const r = (x: number) => Math.round(x * 1e4) / 1e4;
  S[k] = { name, days: days.map((x) => ({ d: x.d, k: Math.round(x.k * 1e6) / 1e6, c: r(x.c), ...(x.h ? { h: x.h.map(r) } : {}) })), edit: null }; save(); emit(); return true;
}
export function remove(k: Kind) { S[k] = null; save(); emit(); }
/** kWh ενός μήνα (0–11) από τον χρήστη· null = όπως στο αρχείο. */
export function setMonth(k: Kind, m: number, v: number | null) { const f = S[k]; if (!f) return; f.edit ||= Array(12).fill(null); f.edit[m] = v; if (f.edit.every((x) => x === null)) f.edit = null; save(); emit(); }
export function resetMonths(k: Kind) { if (S[k]) { S[k]!.edit = null; save(); emit(); } }
if (typeof localStorage !== 'undefined') {
  try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); for (const k of ['power', 'gas'] as Kind[]) if (Array.isArray(j?.[k]?.days) && j[k].days.length) S[k] = j[k]; } catch { /* χωρίς αποθήκευση */ }
}
