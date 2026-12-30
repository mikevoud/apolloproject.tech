/* Υπολογισμός και πίνακας των τιμολογίων (σελίδα /providers/). Τρέχει ίδιος στο build και στον browser. Δεδομένα: src/data/tariffs.json */
export type Rate = number | [number | null, number | null][] | null; // κλίμακα με τιμή null = άγνωστη
export interface Tariff {
  id: string; provider: string; cat: string; name: string; months: number | null; fee: number; rate: Rate; base: Rate;
  mode?: 'zone' | 'step'; included?: number; packYear?: boolean; feeLow?: [number, number]; feeTiers?: [number | null, number][]; refund?: number; ok?: boolean; ttfK?: number; freeFees?: number; night?: number; nightBase?: number | null; dyn?: { a: number; b: number; free?: number; win?: [number, number] }; formula?: string | null; formulaEn?: string | null;
  priceMonth?: string; dual?: boolean; heat?: 'auto' | 'central' | 'both'; cond?: string[]; note?: { el: string; en: string };
}
export const KWH = [200, 300, 400, 500, 600];
export interface View { el: boolean; disc: boolean; full: boolean; reg: Reg; kva: number; sort: number; mine: number | null; dual: string; heat: string; month: string; gas?: GasView;
  /** Ενεργειακά προφίλ: cols = στήλες, night = μερίδιο kWh σε ώρες μειωμένης χρέωσης (0–1), mix = δείχνει την κατηγορία (μπλε, πράσινο…), any = μετρούν και φοιτητικά/Φ/Β στο «φθηνότερο». */
  cols?: number[]; night?: number; mix?: boolean; any?: boolean;
  /** Αρχείο μετρητή (src/lib/usage.ts): kWh και νυχτερινό μερίδιο ανά μήνα. main = αν προηγείται το μηνιαίο ή το ετήσιο ποσό. Στο αέριο τα μερίδια μηνών μπαίνουν στο gas.w. */
  use?: { months: number[]; night?: number[]; main: 'm' | 'y' } }
/** Αέριο (ετήσιος υπολογισμός): w = μερίδιο κάθε μήνα (Ιαν–Δεκ, άθροισμα 1), ttf = TTF κάθε μήνα σε €/MWh ή null (όλοι οι μήνες με το τωρινό), now = τωρινό TTF. */
export interface GasView { w: number[]; ttf: number[] | null; now: number; meter: number; heating: boolean }
export interface Reg {
  electricity: { transmission: number; distKva: number; dist: number; etmear: number; yko: [number | null, number][]; ykoNight: [number | null, number][]; efk: number; special: number; vat: number;
    /** Ωριαίος (έξυπνος) μετρητής: μεταφορά €/kW/μήνα, διανομή €/kVA/έτος και €/kWh, cosφ (παραδοχή). */ hourly: { transKw: number; distKva: number; dist: number; cosf: number } };
  gas: { transmission: number; dist: number; penetration: number; capacity: number; tae: number; efk: number; efkOther: number; special: number; vat: number };
}
/** Ανάλυση λογαριασμού: προμήθεια + ρυθμιζόμενες + φόροι, χωρίς ΕΡΤ και δημοτικά τέλη. Ρεύμα: kwh/μήνα. Αέριο: kwh για μέρος του έτους part (1 = έτος, 1/12 = μήνας). */
export function billRows(supply: number, kwh: number, v: View, part = 1): { el: string; en: string; e: number }[] {
  if (v.gas) {
    const r = v.reg.gas, a = [
      { el: 'Προμήθεια (πάροχος)', en: 'Supply (supplier)', e: supply }, { el: 'Μεταφορά (ΔΕΣΦΑ)', en: 'Transmission (DESFA)', e: kwh * r.transmission },
      { el: 'Διανομή: ενέργεια', en: 'Distribution: energy', e: kwh * (r.dist + r.penetration) }, { el: 'Διανομή: δυναμικότητα μετρητή', en: 'Distribution: meter capacity', e: r.capacity * v.gas.meter * part },
      { el: 'Τέλος ασφάλειας εφοδιασμού', en: 'Security of supply levy', e: kwh * r.tae }, { el: 'Ειδικός φόρος κατανάλωσης', en: 'Excise duty', e: kwh * (v.gas.heating ? r.efk : r.efkOther) }], s = a.reduce((x, y) => x + y.e, 0);
    return [...a, { el: 'Ειδικό τέλος 5‰', en: 'Special levy 5‰', e: s * r.special }, { el: 'ΦΠΑ 6%', en: 'VAT 6%', e: s * r.vat }];
  }
  const r = v.reg.electricity, U = v.use; if (U) kwh = add(U.months); // με αρχείο: ποσά έτους
  // ΥΚΩ: κλίμακες ανά τετράμηνο
  const yko = U ? add([0, 4, 8].map((b) => { const q = U.months.slice(b, b + 4), n = add(q.map((x, i) => x * (U.night?.[b + i] || 0))); return 4 * (band(r.yko, (add(q) - n) / 4) + band(r.ykoNight, n / 4)); })) : band(r.yko, kwh * (1 - (v.night || 0))) + band(r.ykoNight, kwh * (v.night || 0));
  const etmear = kwh * r.etmear, a = [
    { el: 'Προμήθεια (πάροχος)', en: 'Supply (supplier)', e: supply }, { el: 'Μεταφορά (ΑΔΜΗΕ)', en: 'Transmission (ADMIE)', e: kwh * r.transmission },
    { el: 'Διανομή (ΔΕΔΔΗΕ)', en: 'Distribution (DEDDIE)', e: (r.distKva * v.kva) / (U ? 1 : 12) + kwh * r.dist }, { el: 'ΕΤΜΕΑΡ', en: 'ETMEAR (renewables levy)', e: etmear },
    { el: 'ΥΚΩ', en: 'YKO (public service obligations)', e: yko }, { el: 'Ειδικός φόρος κατανάλωσης', en: 'Excise duty', e: kwh * r.efk }], s = a.reduce((x, y) => x + y.e, 0);
  return [...a, { el: 'Ειδικό τέλος 5‰', en: 'Special levy 5‰', e: (s - etmear) * r.special }, { el: 'ΦΠΑ 6%', en: 'VAT 6%', e: s * r.vat }];
}
const add = (a: number[]) => a.reduce((x, y) => x + y, 0), band = (r: [number | null, number][], kwh: number) => energy(r, kwh, 'step')!;
/** Τελικό ποσό (ή σκέτη προμήθεια όταν v.full = false). */
export const final = (supply: number, kwh: number, v: View, part = 1) => (v.full ? billRows(supply, kwh, v, part).reduce((a, b) => a + b.e, 0) : supply);
export const GAS_KWH = [3000, 6000, 9000, 12000, 15000];
const DAYS = [31, 28.25, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const HEAT = [1, 1, 1, 0, 0, 0, 0, 0, 0, 0, 1, 1]; // Νοέ–Μάρ
/** Μηνιαία μερίδια αερίου: το share (0–1) μοιράζεται Νοέ–Μάρ με βαθμοημέρες (18 °C − μέση θερμοκρασία) × ημέρες, το υπόλοιπο ίσα ανά ημέρα όλο τον χρόνο. */
export function gasProfile(temps: number[], share: number) {
  const hd = temps.map((t, i) => HEAT[i] * Math.max(0, 18 - t) * DAYS[i]), H = hd.reduce((a, b) => a + b, 0);
  return DAYS.map((d, i) => (H ? (share * hd[i]) / H : 0) + (1 - (H ? share : 0)) * (d / 365.25));
}
/** €/kWh αερίου τον μήνα m (0–11). null = ο πάροχος δεν δημοσιεύει τύπο, άρα άλλος μήνας δεν υπολογίζεται. */
export function gasPrice(t: Tariff, m: number, v: View): number | null {
  const r = (v.disc ? t.rate : t.base) as number | null, g = v.gas!;
  if (r === null || t.cat !== 'var' || !g.ttf) return r;
  return t.ttfK === undefined ? null : r + (t.ttfK * (g.ttf[m] - (t.priceMonth ? g.ttf[+t.priceMonth.slice(5) - 1] : g.now))) / 1000;
}
/** Μέση τιμή €/kWh του έτους με το προφίλ. */
export function gasAvg(t: Tariff, v: View): number | null {
  let s = 0;
  for (let m = 0; m < 12; m++) { const p = gasPrice(t, m, v); if (p === null) return null; s += p * v.gas!.w[m]; }
  return s;
}
/** Σκέτη προμήθεια: €/μήνα για το ρεύμα (με αρχείο μετρητή €/έτος), €/έτος για το αέριο. */
export function supplyCost(t: Tariff, kwh: number, v: View): number | null {
  if (!v.gas && v.use) {
    const U = v.use;
    if (t.packYear) { const c = cost({ ...t, fee: 0, included: t.included! * 12 }, add(U.months), v.disc); return c === null ? null : c + t.fee * 12; }
    let s = 0;
    for (let m = 0; m < 12; m++) { const c = supplyCost(t, U.months[m], { ...v, use: undefined, night: U.night?.[m] }); if (c === null) return null; s += c; }
    return s;
  }
  if (!v.gas) {
    if (!v.night || t.night === undefined) return cost(t, kwh, v.disc);
    const n = v.disc ? t.night : t.nightBase, d = cost(t, kwh * (1 - v.night), v.disc); // η κλίμακα μετρά τις kWh ημέρας
    return d === null || n === null || n === undefined ? null : d + kwh * v.night * n;
  }
  const p = gasAvg(t, v);
  return p === null ? null : t.fee * (12 - (t.freeFees || 0)) + p * kwh;
}
/** Ό,τι δείχνει ο πίνακας. */
export function total(t: Tariff, kwh: number, v: View): number | null { const s = supplyCost(t, kwh, v); return s === null ? null : final(s, kwh, v) / (v.use && !v.gas ? 12 : 1); }
/** Ένα πρόγραμμα ανά μήνα (Ιαν–Δεκ): k = kWh, s = προμήθεια με το πάγιο, e = ποσό. Το άθροισμα των e είναι το ποσό του έτους. Ρεύμα: μόνο με v.use (αρχείο μετρητή). */
export function monthly(t: Tariff, v: View): { k: number; s: number; e: number }[] | null {
  if (v.gas) {
    const fee = (t.fee * (12 - (t.freeFees || 0))) / 12, r = v.gas.w.map((w, m) => ({ k: w * v.sort, p: gasPrice(t, m, v) }));
    return r.some((x) => x.p === null) ? null : r.map(({ k, p }) => { const s = fee + k * p!; return { k, s, e: final(s, k, v, 1 / 12) }; });
  }
  const U = v.use; if (!U) return null;
  const year = supplyCost(t, 0, v); if (year === null) return null;
  const T = add(U.months), R = v.reg.electricity, one = (m: number): View => ({ ...v, use: undefined, night: U.night?.[m] });
  return U.months.map((k, m) => {
    const s = t.packYear ? t.fee + (T ? ((year - t.fee * 12) * k) / T : 0) : supplyCost(t, k, one(m))!;
    if (!v.full) return { k, s, e: s };
    // το ΥΚΩ του τετραμήνου μοιράζεται στους μήνες του ανάλογα με τις kWh
    const b = m - (m % 4), q = U.months.slice(b, b + 4), Q = add(q), n = add(q.map((x, i) => x * (U.night?.[b + i] || 0)));
    const yko = 4 * (band(R.yko, (Q - n) / 4) + band(R.ykoNight, n / 4)), kn = k * (U.night?.[m] || 0), own = band(R.yko, k - kn) + band(R.ykoNight, kn);
    return { k, s, e: final(s, k, one(m)) + ((Q ? (yko * k) / Q : 0) - own) * (1 + R.vat + R.special) };
  });
}
/** Πίνακας ανάλυσης για το φθηνότερο πρόγραμμα. */
export function billHtml(list: Tariff[], v: View) {
  const b = best(list, v.sort, v); if (!b) return '';
  const rows = billRows(supplyCost(b.t, v.sort, v)!, v.sort, v), L = (a: string, c: string) => (v.el ? a : c);
  return `<caption>${esc(b.t.provider)} · ${esc(b.t.name)}, ${kwhs(Math.round(v.use ? add(v.use.months) : v.sort), v.el)} kWh ${v.gas || v.use ? L('τον χρόνο', 'a year') : L('τον μήνα', 'a month')}</caption><tbody>` + rows.map((r) => `<tr><th scope="row">${v.el ? r.el : r.en}</th><td class="n">${money(r.e, v.el)} €</td></tr>`).join('') + `<tr><th scope="row"><b>${L('Σύνολο', 'Total')}</b></th><td class="n"><b>${money(rows.reduce((a, r) => a + r.e, 0), v.el)} €</b></td></tr></tbody>`;
}

export function energy(r: Exclude<Rate, null>, kwh: number, mode?: string): number | null {
  if (typeof r === 'number') return r * kwh;
  if (mode === 'zone') { const p = r.find(([to]) => to === null || kwh <= to)![1]; return p === null ? null : kwh * p; }
  let sum = 0, from = 0;
  for (const [to, p] of r) {
    const top = to === null ? kwh : Math.min(kwh, to);
    if (top > from) { if (p === null) return null; sum += (top - from) * p; from = top; }
  }
  return sum;
}
/** Κόστος προμήθειας (€/μήνα) μαζί με το πάγιο, ή null όταν δεν υπάρχει τιμή. */
export function cost(t: Tariff, kwh: number, disc = true): number | null {
  const r = disc ? t.rate : t.base;
  const fee = t.feeTiers ? t.feeTiers.find(([to]) => to === null || kwh <= to)![1] : t.feeLow && kwh <= t.feeLow[0] ? t.feeLow[1] : t.fee;
  if (t.included !== undefined) {
    if (!disc && t.base === null) return null;
    if (kwh <= t.included) return fee - (t.included - kwh) * (t.refund || 0);
    const x = r === null ? null : energy(r, kwh - t.included, t.mode); return x === null ? null : fee + x;
  }
  const x = r === null ? null : energy(r, kwh, t.mode); return x === null ? null : fee + x;
}
export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const COND: Record<string, [string, string]> = {
  ontime: ['εμπρόθεσμη πληρωμή', 'on-time payment'], card: ['πάγια εντολή σε κάρτα', 'standing order on card'], ebill: ['e-bill', 'e-bill'],
  night: ['διζωνικό: υπολογισμός με τιμή ημέρας', 'dual-zone: day price used'], pack: ['πακέτο kWh', 'kWh pack'], smart: ['έξυπνος μετρητής', 'smart meter'],
  student: ['μόνο φοιτητές', 'students only'], pv: ['μόνο με Φ/Β και μπαταρία', 'only with PV and battery'],
};
const CAT: Record<string, [string, string]> = { blue: ['μπλε', 'blue'], green: ['πράσινο', 'green'], yellow: ['κίτρινο', 'yellow'], orange: ['πορτοκαλί', 'orange'], fixed: ['σταθερό', 'fixed'], var: ['κυμαινόμενο', 'variable'] };
const MON: [string, string][] = [['Ιαν', 'Jan'], ['Φεβ', 'Feb'], ['Μαρ', 'Mar'], ['Απρ', 'Apr'], ['Μάι', 'May'], ['Ιουν', 'Jun'], ['Ιουλ', 'Jul'], ['Αυγ', 'Aug'], ['Σεπ', 'Sep'], ['Οκτ', 'Oct'], ['Νοε', 'Nov'], ['Δεκ', 'Dec']];

export function columns(v: View) { if (v.use) return [v.sort]; const k = v.cols || (v.gas ? GAS_KWH : KWH); return v.mine && !k.includes(v.mine) ? [...k, v.mine] : k; }
export function select(list: Tariff[], v: View) {
  const f = list.filter((t) => (v.dual === 'all' || (v.dual === 'dual') === !!t.dual) && (v.heat === 'all' || !t.heat || t.heat === 'both' || t.heat === v.heat));
  const key = (t: Tariff) => total(t, v.sort, v) ?? Infinity;
  return f.sort((a, b) => (key(a) === key(b) ? 0 : key(a) - key(b)));
}
export const kwhs = (n: number, el: boolean) => n.toLocaleString(el ? 'el-GR' : 'en-GB');
export function money(n: number, el: boolean) { return n.toLocaleString(el ? 'el-GR' : 'en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
const isGeneral = (t: Tariff, v: View) => (v.any || !t.cond?.some((c) => c === 'student' || c === 'pv'));
/** Το φθηνότερο ανά κατανάλωση (χωρίς φοιτητικά και όσα ζητούν Φ/Β). */
export function best(list: Tariff[], kwh: number, v: View) {
  let b: { t: Tariff; c: number } | null = null;
  for (const t of list) { const c = isGeneral(t, v) ? total(t, kwh, v) : null; if (c !== null && (!b || c < b.c)) b = { t, c }; }
  return b;
}
export function tilesHtml(list: Tariff[], v: View) {
  if (v.use) { // αρχείο μετρητή: τα τρία φθηνότερα
    const L = (a: string, b: string) => (v.el ? a : b), y = (c: number) => (v.gas ? c : c * 12), a = `€${L('/μήνα', '/month')}`, b = `€${L('/έτος', '/year')}`, M = v.use.main === 'm';
    return list.filter((t) => isGeneral(t, v)).map((t) => ({ t, c: total(t, v.sort, v) })).filter((x) => x.c !== null).sort((p, q) => p.c! - q.c!).slice(0, 3)
      .map(({ t, c }, i) => `<div class="pv-tile"><div class="l">${[L('Φθηνότερο με το αρχείο σας', 'Cheapest with your file'), L('Δεύτερο', 'Second'), L('Τρίτο', 'Third')][i]}</div><div class="v">${money(M ? y(c!) / 12 : y(c!), v.el)}<small>${M ? a : b}</small></div><div class="s">${esc(t.provider)} · ${esc(t.name)}${t.dual ? L(' (ρεύμα + αέριο)', ' (power + gas)') : ''}<br>${money(M ? y(c!) : y(c!) / 12, v.el)} ${M ? b : a}</div></div>`).join('');
  }
  const per = v.gas ? (v.el ? '/έτος' : '/year') : (v.el ? '/μήνα' : '/month');
  return columns(v).map((q) => {
    const b = best(list, q, v);
    return `<div class="pv-tile"><div class="l">${v.el ? 'Φθηνότερο στις' : 'Cheapest at'} ${kwhs(q, v.el)} kWh</div>` +
      (b ? `<div class="v">${money(b.c, v.el)}<small>€${per}</small></div><div class="s">${esc(b.t.provider)} · ${esc(b.t.name)}${b.t.dual ? (v.el ? ' (ρεύμα + αέριο)' : ' (power + gas)') : ''}</div>` : '<div class="v">–</div>') + '</div>';
  }).join('');
}
export function tableHtml(list: Tariff[], v: View) {
  const el = v.el, cols = columns(v), L = (a: string, b: string) => (el ? a : b);
  const num = (n: number) => { const s = String(+n.toFixed(5)); return el ? s.replace('.', ',') : s; };
  const mins = cols.map((q) => best(list, q, v)?.c);
  const price = (t: Tariff) => {
    if (v.gas?.ttf && t.cat === 'var') { const a = gasAvg(t, v); return a === null ? '–' : `<b>${num(+a.toFixed(4))}</b><span class="tr-b">${L('μέση έτους', 'year average')}</span>`; }
    const r = v.disc ? t.rate : t.base, nr = v.night ? (v.disc ? t.night : t.nightBase) : undefined, N = nr ? `<span class="tr-b">${L('νύχτα', 'night')}: <b>${num(nr)}</b></span>` : '';
    if (Array.isArray(r)) return r.map(([to, p], i) => `<span class="tr-b">${to === null ? '&gt; ' + r[i - 1][0] : '≤ ' + to}: <b>${p === null ? '–' : num(p)}</b></span>`).join('') + N;
    if (r !== null) return `<b>${num(r)}</b>${t.included !== undefined ? `<span class="tr-b">${L('πάνω από', 'above')} ${Math.round(t.included)}</span>` : ''}${N}`;
    return '–';
  };
  const body = list.map((t) => {
    const tags = [
      v.mix ? `<i class="tr-tag c-${t.cat}">${CAT[t.cat][el ? 0 : 1]}</i>` : '',
      v.night && t.night !== undefined ? `<i class="tr-tag dual">${L('νυχτερινή τιμή', 'night price')}</i>` : '',
      t.dual ? `<i class="tr-tag dual">${L('ρεύμα + αέριο', 'power + gas')}</i>` : '',
      t.heat === 'central' ? `<i class="tr-tag">${L('κεντρική θέρμανση', 'central heating')}</i>` : '',
      t.priceMonth && t.priceMonth !== v.month ? `<i class="tr-tag">${L('τιμή', 'price of')} ${MON[+t.priceMonth.slice(5) - 1][el ? 0 : 1]}</i>` : '',
    ].join('');
    if (v.gas?.ttf && t.cat === 'var' && t.ttfK === undefined) t = { ...t, note: { el: 'Ο πάροχος δεν δημοσιεύει τύπο, άρα οι προηγούμενοι μήνες δεν υπολογίζονται.', en: 'The supplier publishes no formula, so past months cannot be calculated.' } };
    const f = el ? t.formula : t.formulaEn;
    const sub = [f, ...(t.cond || []).filter((c) => !(v.night && c === 'night')).map((c) => COND[c]?.[el ? 0 : 1] || c)].filter(Boolean).join(' · ');
    return `<tr><th scope="row"><span class="tr-p">${esc(t.provider)}</span><span class="tr-n">${esc(t.name)}</span>${tags}` +
      `${sub ? `<small>${esc(sub)}</small>` : ''}${t.note ? `<small>${esc(el ? t.note.el : t.note.en)}</small>` : ''}</th>` +
      `<td class="n">${price(t)}</td><td class="n">${t.feeTiers ? t.feeTiers.map(([to, f], i) => `<span class="tr-b">${to === null ? '&gt; ' + t.feeTiers![i - 1][0] : '≤ ' + to}: ${money(f, el)}</span>`).join('') : money(t.fee, el)}${t.feeLow ? `<span class="tr-b">≤ ${t.feeLow[0]}: ${money(t.feeLow[1], el)}</span>` : ''}</td><td class="n">${t.months ? t.months + ' ' + L('μήνες', 'mo.') : '–'}</td>` +
      cols.map((q, i) => { const c = total(t, q, v); if (v.use) { const y = c === null ? null : v.gas ? c : c * 12, w = c !== null && c === mins[0] && isGeneral(t, v) ? ' win' : ''; return [y === null ? null : y / 12, y].map((x) => `<td class="n${w}">${x === null ? '–' : money(x, el)}</td>`).join(''); } return `<td class="n${c !== null && c === mins[i] && isGeneral(t, v) ? ' win' : ''}">${c === null ? '–' : money(c, el)}</td>`; }).join('') + '</tr>';
  }).join('');
  return `<thead><tr><th scope="col">${L('Πάροχος και πρόγραμμα', 'Supplier and plan')}</th><th scope="col" class="n">€/kWh</th><th scope="col" class="n">${v.gas ? L('Πάγιο €/μήνα', 'Fee €/month') : L('Πάγιο €', 'Fee €')}</th><th scope="col" class="n">${L('Διάρκεια', 'Term')}</th>` +
    (v.use ? [L('€/μήνα (μέσος)', '€/month (average)'), L('€/έτος', '€/year')].map((x) => `<th scope="col" class="n">${x}</th>`) : cols.map((q) => `<th scope="col" class="n" aria-sort="${q === v.sort ? 'ascending' : 'none'}"><button type="button" data-sort="${q}">${kwhs(q, el)} kWh${q === v.sort ? ' ▲' : ''}</button></th>`)).join('') +
    `</tr></thead><tbody>${body || `<tr><td colspan="${cols.length + 5}">${L('Κανένα πρόγραμμα με αυτά τα φίλτρα.', 'No plan matches these filters.')}</td></tr>`}</tbody>`;
}
