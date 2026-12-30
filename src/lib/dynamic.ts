/* Δυναμικά (πορτοκαλί) προγράμματα: κόστος με ωριαίες τιμές 30 ημερών και ωριαίο προφίλ κατανάλωσης. */
import type { Tariff } from './tariffs';
export interface Day { d: string; h: (number | null)[] }
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const norm = (a: number[]) => { const s = sum(a); return s > 0 ? a.map((x) => x / s) : a.map(() => 1 / a.length); };
/** Συμπληρώνει την ώρα που λείπει (αλλαγή ώρας) με την προηγούμενη. */
export const fill = (h: (number | null)[]) => { const o: number[] = []; h.forEach((v, i) => o.push(v ?? o[i - 1] ?? h.find((x) => x !== null) ?? 0)); return o; };
/** €/kWh ανά ώρα για ένα πρόγραμμα (ή η χονδρική όταν dyn = null), χωρίς πάγιο και ΦΠΑ. */
export function hourly(day: Day, dyn: Tariff['dyn'] | null): number[] {
  const p = fill(day.h).map((x) => (dyn ? (dyn.a * x) / 1000 + dyn.b : x / 1000));
  if (dyn?.free) { const s = cheapest(p, dyn.free); for (let i = s; i < s + dyn.free; i++) p[i] = 0; }
  return p;
}
/** Αρχή του φθηνότερου συνεχόμενου διαστήματος n ωρών. */
export function cheapest(p: number[], n: number) { let b = 0, bs = Infinity; for (let i = 0; i + n <= p.length; i++) { const s = sum(p.slice(i, i + n)); if (s < bs) { bs = s; b = i; } } return b; }
/** Μέση τιμή €/kWh για το προφίλ w (24 μερίδια με άθροισμα 1), μέσος όρος όλων των ημερών. */
export function avgPrice(days: Day[], dyn: Tariff['dyn'] | null, w: number[]) { return sum(days.map((d) => sum(hourly(d, dyn).map((p, i) => p * w[i])))) / days.length; }
export function dynCost(t: Tariff, days: Day[], w: number[], kwh: number) { return t.dyn && days.length ? t.fee + kwh * avgPrice(days, t.dyn, w) : null; }

export interface Appliance { on: boolean; kwh: number; uses: number; start: number; hours: number }
/** kWh/μήνα ανά ώρα από τις συσκευές. */
export function applianceLoad(list: Appliance[]) {
  const o = Array(24).fill(0) as number[];
  for (const a of list) if (a.on) for (let i = 0; i < a.hours; i++) o[(a.start + i) % 24] += (a.kwh * a.uses) / a.hours;
  return o;
}
/** Βάση + συσκευές → μερίδια 24 ωρών και συνολικές kWh (οι συσκευές είναι μέσα στο σύνολο, εκτός αν το ξεπερνούν). */
export function combine(base: number[], list: Appliance[], kwh: number) {
  const a = applianceLoad(list), s = sum(a), rest = Math.max(0, kwh - s), b = norm(base);
  return { w: norm(a.map((x, i) => x + rest * b[i])), kwh: Math.max(kwh, s), appliances: s };
}

const n = (s: string) => { const t = s.trim().replace(/^"|"$/g, ''); if (!/^-?\d+([.,]\d+)?$/.test(t)) return NaN; return parseFloat(t.replace(',', '.')); };
/** Διαβάζει CSV με μία μέτρηση ανά γραμμή (ημερομηνία, ώρα, kWh) ή μία ημέρα ανά γραμμή (ημερομηνία + 24/96 στήλες). */
export function parseCsv(text: string): { w: number[]; monthly: number; days: number } | null {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim());
  const sep = [';', '\t', ','].map((c) => [c, lines.slice(0, 20).join('').split(c).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  const h = Array(24).fill(0) as number[], days = new Set<string>();
  const dre = /(\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|\d{1,2}[-/.]\d{1,2}[-/.]\d{4})/;
  for (const l of lines) {
    const d = l.match(dre); if (!d) continue;
    const c = l.split(sep);
    const rest = c.filter((x) => !dre.test(x)), nums = rest.map(n);
    const wide = nums.filter((x) => !isNaN(x));
    if (wide.length >= 96) { wide.slice(0, 96).forEach((x, i) => { h[i >> 2] += Math.max(0, x); }); days.add(d[0]); continue; }
    if (wide.length >= 24) { wide.slice(0, 24).forEach((x, i) => { h[i] += Math.max(0, x); }); days.add(d[0]); continue; }
    const t = l.replace(d[0], ' ').match(/(?:^|[^\d])(\d{1,2}):(\d{2})/); if (!t || +t[1] > 24) continue;
    const v = nums.find((x) => !isNaN(x)); if (v === undefined) continue;
    h[+t[1] % 24] += Math.max(0, v); days.add(d[0]);
  }
  const s = sum(h);
  return s > 0 && days.size ? { w: norm(h), monthly: Math.round((s / days.size) * 30), days: days.size } : null;
}
