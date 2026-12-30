/* Δυναμικά (πορτοκαλί) προγράμματα: κόστος με ωριαίες τιμές ενός έτους και ωριαίο προφίλ κατανάλωσης. */
import type { Tariff } from './tariffs';
export interface Day { d: string; h: (number | null)[] }
export const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
export const norm = (a: number[]) => { const s = sum(a); return s > 0 ? a.map((x) => x / s) : a.map(() => 1 / a.length); };
/** Συμπληρώνει την ώρα που λείπει (αλλαγή ώρας) με την προηγούμενη. */
export const fill = (h: (number | null)[]) => { const o: number[] = []; h.forEach((v, i) => o.push(v ?? o[i - 1] ?? h.find((x) => x !== null) ?? 0)); return o; };
/** €/kWh ανά ώρα για ένα πρόγραμμα (ή η χονδρική όταν dyn = null), χωρίς πάγιο και ΦΠΑ. */
export function hourly(day: Day, dyn: Tariff['dyn'] | null): number[] {
  const p = fill(day.h).map((x) => (dyn ? (dyn.a * x) / 1000 + dyn.b : x / 1000));
  // Ώρες με μηδενική χρέωση: οι φθηνότερες συνεχόμενες, μέσα στο διάστημα win αν το ορίζει ο πάροχος (αρνητικές τιμές μένουν)
  if (dyn?.free) { const [a, b] = dyn.win || [0, 24], s = a + cheapest(p.slice(a, b), dyn.free); for (let i = s; i < s + dyn.free; i++) p[i] = Math.min(0, p[i]); }
  return p;
}
/** Αρχή του φθηνότερου συνεχόμενου διαστήματος n ωρών. */
export function cheapest(p: number[], n: number) { let b = 0, bs = Infinity; for (let i = 0; i + n <= p.length; i++) { const s = sum(p.slice(i, i + n)); if (s < bs) { bs = s; b = i; } } return b; }
/** Μέση τιμή €/kWh για το προφίλ w (24 μερίδια με άθροισμα 1), μέσος όρος όλων των ημερών. */
export function avgPrice(days: Day[], dyn: Tariff['dyn'] | null, w: number[]) { return sum(days.map((d) => sum(hourly(d, dyn).map((p, i) => p * w[i])))) / days.length; }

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

/** Μέση τιμή €/kWh έτους με αρχείο μετρητή: κάθε ημέρα τιμών παίρνει τις ώρες της ίδιας ημερομηνίας από το αρχείο (byDate), αλλιώς το μέσο 24ωρο του μήνα (shape)· κάθε μήνας ζυγίζει όσο οι kWh του (months, Ιαν–Δεκ). */
export function usePrice(days: Day[], dyn: Tariff['dyn'] | null, months: number[], shape: number[][], byDate: Map<string, number[]> | null) {
  const E = Array(12).fill(0) as number[], K = Array(12).fill(0) as number[], own = Array(12).fill(0) as number[], cnt = Array(12).fill(0) as number[];
  if (byDate) for (const [d, h] of byDate) { const m = +d.slice(5, 7) - 1; own[m] += sum(h); cnt[m]++; }
  for (const d of days) { const m = +d.d.slice(5, 7) - 1, k = cnt[m] ? own[m] / cnt[m] : 1, u = byDate?.get(d.d) || shape[m].map((x) => x * k), p = hourly(d, dyn); for (let h = 0; h < 24; h++) { E[m] += p[h] * u[h]; K[m] += u[h]; } }
  const all = sum(E) / (sum(K) || 1), T = sum(months) || 1; // μήνας χωρίς τιμές: μέση όλων
  return sum(months.map((x, m) => (x / T) * (K[m] ? E[m] / K[m] : all)));
}

const S = (f: (h: number) => number) => norm(Array.from({ length: 24 }, (_, h) => f(h)));
/** Έτοιμα 24ωρα (μερίδια ανά ώρα). */
export const PROF: Record<string, number[]> = {
  away: S((h) => (h < 6 ? 2 : h < 9 ? 4 : h < 17 ? 2 : h < 23 ? 8 : 4)), home: S((h) => (h < 7 ? 2 : h < 9 ? 4 : h < 23 ? 5.5 : 3)),
  morning: S((h) => (h < 6 ? 2 : h < 9 ? 4 : h < 13 ? 12 : h < 17 ? 3 : h < 23 ? 4 : 2)),
  evening: S((h) => (h < 1 ? 9 : h < 8 ? 2 : h < 19 ? 2.5 : 10)), ev: S((h) => (h >= 1 && h < 6 ? 14 : h < 17 ? 2 : h < 23 ? 5 : 3)),
  solar: S((h) => (h >= 11 && h < 16 ? 11 : h < 7 ? 2 : h < 17 ? 3 : 4.5)), flat: S(() => 1),
};
