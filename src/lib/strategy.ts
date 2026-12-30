/* Ωριαία προσομοίωση ενός έτους για τα πορτοκαλί προγράμματα και τις στρατηγικές με μπαταρία, Φ/Β ή μεταφορά κατανάλωσης (/providers/).
   Ρυθμιζόμενες με ωριαίο (έξυπνο) μετρητή: τιμές στο regulated.electricity.hourly του tariffs.json. Κανόνες και ώρες αιχμής: τιμοκατάλογος ΔΕΗ myHome Enter 11.26, σελ. 3–4
   (https://www.dei.gr/media/bh5d3rwj/myhome-enter-1126.pdf). Διανομή: ΜΠΧ × μέση ισχύς στις ώρες αιχμής δικτύου ÷ cosφ. Μεταφορά: μέσος όρος των 80 μεγαλύτερων τετάρτων στις ώρες αιχμής συστήματος κάθε μήνα (εδώ: 20 μεγαλύτερες ώρες). */
import { cheapest, fill, hourly, sum, type Day } from './dynamic';
import { energy, type Reg, type Tariff } from './tariffs';
import { MDAYS, type Usage } from './usage';

/** Επίσημες αργίες δικτύου και συστήματος (με το ορθόδοξο Πάσχα). */
function holidays(y: number) {
  const a = y % 4, b = y % 7, c = y % 19, d = (19 * c + 15) % 30, e = (2 * a + 4 * b - d + 34) % 7, m = Math.floor((d + e + 114) / 31), k = ((d + e + 114) % 31) + 1;
  const E = Date.UTC(y, m - 1, k + 13), day = (n: number) => new Date(E + n * 864e5).toISOString().slice(0, 10);
  return new Set([...['01-01', '01-06', '03-25', '05-01', '08-15', '10-28', '12-25', '12-26'].map((x) => `${y}-${x}`), day(-1), day(0), day(1)]);
}
const HOL = new Map<number, Set<string>>();
export function working(d: string) { const y = +d.slice(0, 4), w = new Date(d + 'T12:00:00Z').getUTCDay(); if (!HOL.has(y)) HOL.set(y, holidays(y)); return w > 0 && w < 6 && !HOL.get(y)!.has(d); }
/** Ώρα αιχμής δικτύου διανομής. */
export function netPeak(d: string, h: number) {
  if (!working(d)) return false; const x = d.slice(5), r = (a: number, b: number, c: number, e: number) => (h >= a && h < b) || (h >= c && h < e);
  return x <= '02-15' || x >= '11-16' ? r(10, 13, 18, 21) : x <= '05-15' ? r(11, 14, 19, 21) : x <= '08-15' ? r(11, 16, 18, 20) : r(12, 15, 19, 21);
}
/** Ώρα μέγιστης ζήτησης συστήματος μεταφοράς. */
export function sysPeak(d: string, h: number) { if (!working(d)) return false; const m = +d.slice(5, 7), a = m >= 11 || m === 1 ? 17 : m <= 3 ? 18 : m <= 8 ? 19 : 18; return h >= a && h < a + 5; }

export interface Setup {
  /** kWh ανά ώρα της ημέρας, χωρίς τη μεταφερόμενη κατανάλωση. */
  load: (d: string) => number[];
  /** kWh την ημέρα που μεταφέρονται στο φθηνό τρίωρο (π.χ. αυτοκίνητο, θερμοσίφωνας). */
  move?: (d: string) => number;
  /** Παραγωγή Φ/Β, kWh ανά ώρα. */
  pv?: (d: string) => number[];
  /** Μπαταρία: ωφέλιμες kWh, ισχύς φόρτισης kW, απόδοση κύκλου 0–1, φόρτιση από το δίκτυο στο φθηνό τρίωρο. */
  batt?: { kwh: number; kw: number; eff: number; grid: boolean; /** kW που καίει ο ίδιος ο εξοπλισμός όλο το 24ωρο */ own: number; /** kW που τραβά πάντα από το δίκτυο ο μετατροπέας (Victron ESS «Grid setpoint», προεπιλογή 50 W)· 0 = πλήρης αποσύνδεση */ min: number; /** μέρος της αναμενόμενης ηλιοφάνειας που λογαριάζεται όταν αποφασίζεται η φόρτιση */ trust: number };
}
export interface Month { grid: number; supply: number; trans: number; dist: number; etmear: number; yko: number; efk: number; special: number; vat: number; total: number }
export interface Result { months: Month[]; year: Month; use: number; pv: number; /** kWh δικτύου μέσα στο τρίωρο */ inWin: number; /** ώρες τον χρόνο χωρίς δίκτυο (πέρα από την ελάχιστη λήψη) */ off: number; gridH: number[]; useH: number[]; /** kWh δικτύου ανά ημέρα, πέρα από την ελάχιστη λήψη: σύνολο και εκτός τριώρου */ gridD: number[]; outD: number[] }
const zero = (): Month => ({ grid: 0, supply: 0, trans: 0, dist: 0, etmear: 0, yko: 0, efk: 0, special: 0, vat: 0, total: 0 });

/** dyn = null: μόνο οι kWh από το δίκτυο (για σύγκριση με προγράμματα απλού μετρητή). fee = €/μήνα. */
export function simulate(days: Day[], t: Tariff | null, o: Setup, R: Reg['electricity']): Result {
  const H = R.hourly, N = days.length, M = Array.from({ length: 12 }, zero), n = Array(12).fill(0) as number[];
  // Το τρίωρο ορίζεται από τη χονδρική, όπως στους όρους του ΗΡΩΝ (μεταξύ 10:00 και 22:00)
  const win = days.map((d) => 10 + cheapest(fill(d.h).slice(10, 22), 3));
  const use = new Float64Array(N * 24), gen = new Float64Array(N * 24), grid = new Float64Array(N * 24);
  days.forEach((d, i) => { const l = o.load(d.d), g = o.pv?.(d.d), mv = (o.move?.(d.d) || 0) / 3; for (let h = 0; h < 24; h++) { use[i * 24 + h] = l[h] + (h >= win[i] && h < win[i] + 3 ? mv : 0); gen[i * 24 + h] = g ? g[h] : 0; } });
  const B = o.batt?.kwh ? o.batt : null, low = B?.min || 0; let soc = 0;
  // Η ελάχιστη λήψη καλύπτει μέρος της κατανάλωσης κάθε ώρα και προστίθεται στο δίκτυο στο τέλος
  if (B) for (let k = 0; k < use.length; k++) use[k] = Math.max(0, use[k] + B.own - low);
  const run = (k: number, charge = 0) => { // μία ώρα· charge = kWh από το δίκτυο προς τη μπαταρία
    let x = use[k] - gen[k];
    if (!B) { grid[k] = Math.max(0, x); return; }
    if (x < 0) { soc = Math.min(B.kwh, soc + Math.min(-x, B.kw) * B.eff); x = 0; }
    else if (!charge) { const y = Math.min(x, soc); soc -= y; x -= y; }
    const c = Math.min(charge, (B.kwh - soc) / B.eff); soc += c * B.eff; grid[k] = x + c;
  };
  for (let i = 0; i < N; i++) {
    const a = i * 24 + win[i], b = i + 1 < N ? (i + 1) * 24 + win[i + 1] : N * 24;
    if (!i) for (let k = 0; k < a; k++) run(k);
    if (B?.grid) {
      // Πόση ενέργεια χρειάζεται στο τέλος του τριώρου για να βγει ως το επόμενο (αφήνει χώρο για τον ήλιο)
      let need = 0; for (let k = b - 1; k >= a + 3; k--) { const x = use[k] - gen[k] * B.trust; need = x > 0 ? Math.min(B.kwh, need + x) : Math.max(0, need + Math.max(x, -B.kw) * B.eff); }
      let sun = 0; for (let k = a; k < a + 3; k++) sun += Math.min(B.kw, Math.max(0, gen[k] * B.trust - use[k])) * B.eff;
      let left = Math.max(0, need - soc - sun) / B.eff; const q = [0, 0, 0];
      // Πρώτα οι ώρες του τριώρου που δεν είναι αιχμή δικτύου
      for (const j of [0, 1, 2].sort((x, y) => +netPeak(days[i].d, win[i] + x) - +netPeak(days[i].d, win[i] + y))) { const room = Math.max(0, B.kw - Math.max(0, gen[a + j] - use[a + j])); q[j] = Math.min(left, room); left -= q[j]; }
      for (let j = 0; j < 3; j++) { const k = a + j, x = use[k] - gen[k]; if (x > 0) { grid[k] = x; const c = Math.min(q[j], (B.kwh - soc) / B.eff); soc += c * B.eff; grid[k] += c; } else { run(k); const c = Math.min(q[j], (B.kwh - soc) / B.eff); soc += c * B.eff; grid[k] += c; } }
    } else for (let k = a; k < a + 3; k++) run(k);
    for (let k = a + 3; k < b; k++) run(k);
  }
  const top: number[][] = Array.from({ length: 12 }, () => []), gridH = Array(24).fill(0) as number[], useH = Array(24).fill(0) as number[];
  let peaks = 0, inWin = 0, off = 0; const gridD = Array(N).fill(0) as number[], outD = Array(N).fill(0) as number[];
  days.forEach((d, i) => {
    const m = +d.d.slice(5, 7) - 1, p = t?.dyn ? hourly(d, t.dyn) : null, X = M[m]; n[m]++;
    for (let h = 0; h < 24; h++) {
      const g = grid[i * 24 + h] + low; X.grid += g; gridH[h] += g / N; useH[h] += (use[i * 24 + h] + low) / N; if (p) X.supply += p[h] * g; if (g < low + 1e-3) off++; gridD[i] += g - low; if (h < win[i] || h >= win[i] + 3) outD[i] += g - low;
      if (h >= win[i] && h < win[i] + 3) inWin += g;
      if (netPeak(d.d, h)) { peaks++; X.dist += g; } if (sysPeak(d.d, h)) top[m].push(g);
    }
  });
  M.forEach((X, m) => {
    X.supply += t?.fee || 0;
    X.dist = (H.distKva * X.dist) / (peaks || 1) / H.cosf + (X.grid * H.dist) / H.cosf;
    const q = top[m].sort((a, b) => b - a).slice(0, 20); X.trans = q.length ? (H.transKw * sum(q)) / q.length : 0;
    X.etmear = X.grid * R.etmear; X.efk = X.grid * R.efk;
  });
  for (const b of [0, 4, 8]) { const q = M.slice(b, b + 4), G = sum(q.map((x) => x.grid)), y = 4 * energy(R.yko, G / 4, 'step')!; q.forEach((x) => (x.yko = G ? (y * x.grid) / G : 0)); }
  const year = zero();
  M.forEach((X) => { const s = X.supply + X.trans + X.dist + X.etmear + X.yko + X.efk; X.special = (s - X.etmear) * R.special; X.vat = s * R.vat; X.total = s + X.special + X.vat; (Object.keys(year) as (keyof Month)[]).forEach((k) => (year[k] += X[k])); });
  return { months: M, year, use: sum([...use]) + low * use.length, pv: sum([...gen]), inWin, off, gridH, useH, gridD, outD };
}

/** kWh ανά ώρα κάθε ημέρας: από το αρχείο μετρητή (ίδια ημερομηνία, αλλιώς μέσο 24ωρο του μήνα) ή από kwh/μήνα και μερίδια w. scale = μέρος της κατανάλωσης. */
export function loadOf(u: Usage | null, w: number[], kwh: number, scale = 1): (d: string) => number[] {
  if (!u) { const o = w.map((x) => (x * kwh * scale * 12) / 365.25); return () => o; }
  const own = Array(12).fill(0) as number[], cnt = Array(12).fill(0) as number[];
  if (u.byDate) for (const [d, h] of u.byDate) { const m = +d.slice(5, 7) - 1; own[m] += sum(h); cnt[m]++; }
  return (d) => { const m = +d.slice(5, 7) - 1, day = u.months[m] / MDAYS[m], x = u.byDate?.get(d), a = cnt[m] ? own[m] / cnt[m] : 0, s = x && a ? x.map((y) => (y / a) * day) : (u.shape?.[m] || w).map((y) => y * day); return s.map((y) => y * scale); };
}

/* ---------- ημέρες χωρίς ήλιο ----------
   Σύγκριση με μια ηλιόλουστη ημέρα του ίδιου μήνα (90ό εκατοστημόριο της ημερήσιας παραγωγής): κάτω από το 1/4 = χωρίς ήλιο, κάτω από το 1/2 = λίγος ήλιος. */
export interface SunMonth { kwh: number; dark: number; low: number; run: number; need: number; grid: number; out: number }
const clear = (l: number[]) => [...l].sort((a, b) => a - b)[Math.floor(l.length * 0.9)] || 0;
const byMonth = (days: Day[]) => { const M = Array.from({ length: 12 }, () => [] as number[]); days.forEach((d, i) => M[+d.d.slice(5, 7) - 1].push(i)); return M; };
export interface SunStats { from: number; to: number; months: { dark: number; low: number; run: number; max: number; clear: number; q: number[] }[] }
/** Τυπικός χρόνος: κρατά τη σειρά των ημερών του τελευταίου έτους (ποιες ήταν καλές και ποιες κακές, άρα και τη σχέση με τις τιμές), αλλά κάθε μήνας παίρνει τις ημερήσιες αποδόσεις των στατιστικών. kwh = παραγωγή έτους. */
export function typical(days: Day[], pv: (d: string) => number[], S: SunStats, kwh: number): Map<string, number[]> {
  const g = days.map((d) => pv(d.d)), t = g.map(sum), k = kwh / sum(S.months.map((m, i) => (sum(m.q) / m.q.length) * (i === 1 ? 28.25 : MDAYS[i]))), out = new Map<string, number[]>();
  byMonth(days).forEach((ix, m) => { const q = S.months[m].q; [...ix].sort((a, b) => t[a] - t[b]).forEach((i, r) => { const v = q[Math.floor(((r + 0.5) / ix.length) * q.length)] * k; out.set(days[i].d, g[i].map((x) => (t[i] ? (x / t[i]) * v : 0))); }); });
  return out;
}
/** Παραγωγή kWh ανά ώρα για κάθε ημέρα, με extra επιπλέον ημέρες τον μήνα χωρίς ήλιο (10% μιας ηλιόλουστης), μοιρασμένες μέσα στον μήνα. */
export function withDark(days: Day[], pv: (d: string) => number[], extra: number): Map<string, number[]> {
  const g = days.map((d) => pv(d.d)), t = g.map(sum), out = g.slice();
  if (extra > 0) byMonth(days).forEach((ix) => {
    const c = clear(ix.map((i) => t[i])), used = new Set(ix.filter((i) => t[i] < c / 4));
    for (let j = 0; j < Math.min(extra, ix.length); j++) {
      const s = Math.floor(((j + 0.5) * ix.length) / extra); let k = 0; while (k < ix.length && used.has(ix[(s + k) % ix.length])) k++;
      if (k === ix.length) break; const i = ix[(s + k) % ix.length]; used.add(i); out[i] = g[i].map((x) => (t[i] ? (x / t[i]) * c * 0.1 : 0));
    }
  });
  return new Map(days.map((d, i) => [d.d, out[i]]));
}
export function sunMonths(days: Day[], pv: Map<string, number[]>, r: Result): SunMonth[] {
  const t = days.map((d) => sum(pv.get(d.d)!));
  return byMonth(days).map((ix) => {
    const c = clear(ix.map((i) => t[i])), m: SunMonth = { kwh: 0, dark: 0, low: 0, run: 0, need: 0, grid: 0, out: 0 }; let run = 0, last = -2;
    for (const i of ix) { m.kwh += t[i]; const lo = t[i] < c / 2; if (t[i] < c / 4) m.dark++; else if (lo) m.low++; run = lo ? (last === i - 1 ? run + 1 : 1) : 0; if (lo) last = i; m.run = Math.max(m.run, run); if (r.gridD[i] > 0.05) m.need++; m.grid += r.gridD[i]; m.out += r.outD[i]; }
    return m;
  });
}
