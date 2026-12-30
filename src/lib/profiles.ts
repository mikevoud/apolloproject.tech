/* Ενεργειακά προφίλ (σελίδα /providers/, ομάδα «Ενεργειακό προφίλ» στο αριστερό μενού): για κάθε πάροχο το πρόγραμμά του που βγαίνει φθηνότερο στο προφίλ, συν όσα έχουν ειδικούς όρους γι' αυτό (special). */
import { esc, kwhs, money, total, type Tariff, type View } from './tariffs';
export interface Profile {
  k: string; unit: 'electricity' | 'gas' | 'both'; cols: number[]; sort: number; night?: number; dot: string;
  only?: (t: Tariff) => boolean; special?: (t: Tariff) => boolean;
  t: [string, string]; h: [string, string]; p: [string, string];
}
const HOURS: [string, string] = ['Οι ώρες μειωμένης χρέωσης είναι 02:00–05:00 και 12:00–15:00 από Νοέμβριο έως Μάρτιο, 02:00–04:00 και 11:00–15:00 από Απρίλιο έως Οκτώβριο.', 'Reduced-rate hours are 02:00–05:00 and 12:00–15:00 from November to March, 02:00–04:00 and 11:00–15:00 from April to October.'];
export const PROFILES: Profile[] = [
  { k: 'p-night', unit: 'electricity', cols: [200, 300, 400, 500, 600], sort: 300, night: 40, dot: '#3b8ebb', special: (t) => t.night !== undefined,
    t: ['Νυχτερινό', 'Night rate'], h: ['Κατανάλωση σε ώρες νυχτερινού', 'Usage in reduced-rate hours'],
    p: [`Για σπίτια με διζωνικό μετρητή που μεταφέρουν θερμοσίφωνα, πλυντήρια ή θέρμανση στις ώρες μειωμένης χρέωσης. ${HOURS[0]} Όπου δεν βρέθηκε χωριστή νυχτερινή τιμή, υπολογίζεται η τιμή ημέρας όλο το 24ωρο.`, `For homes with a dual-zone meter that move the water heater, washing or heating to reduced-rate hours. ${HOURS[1]} Where no separate night price was found, the day price is used around the clock.`] },
  { k: 'p-ev', unit: 'electricity', cols: [400, 600, 800, 1000, 1200], sort: 600, night: 60, dot: '#3b8ebb', special: (t) => t.night !== undefined,
    t: ['Αυτοκίνητο', 'Electric car'], h: ['Φόρτιση ηλεκτρικού αυτοκινήτου', 'Electric car charging'],
    p: [`Μεγάλη κατανάλωση, κυρίως σε ώρες μειωμένης χρέωσης. ${HOURS[0]} Αν έχετε έξυπνο μετρητή, δείτε και το «Πορτοκαλί» με το προφίλ «Φόρτιση αυτοκινήτου τη νύχτα».`, `High usage, mostly in reduced-rate hours. ${HOURS[1]} If you have a smart meter, also see “Orange” with the “Car charging at night” profile.`] },
  { k: 'p-small', unit: 'electricity', cols: [50, 100, 150, 200, 250], sort: 150, dot: '#3b8ebb',
    t: ['Μικρό σπίτι', 'Small home'], h: ['Μικρή κατανάλωση ή εξοχικό', 'Low usage or holiday home'],
    p: ['Για ένα άτομο, γκαρσονιέρα ή σπίτι που μένει κλειστό πολλούς μήνες. Εδώ μετρά πολύ το πάγιο: ένα πρόγραμμα με ακριβότερη κιλοβατώρα και μηδενικό πάγιο μπορεί να βγαίνει φθηνότερο.', 'For one person, a studio or a home that stays closed for months. The fixed fee matters most here: a plan with a dearer kWh and no fee can work out cheaper.'] },
  { k: 'p-large', unit: 'electricity', cols: [600, 800, 1000, 1200, 1500], sort: 800, dot: '#3b8ebb', special: (t) => ['dei-maxima', 'dei-heatpump'].includes(t.id),
    t: ['Μεγάλο σπίτι', 'Large home'], h: ['Μεγάλη κατανάλωση ή αντλία θερμότητας', 'High usage or heat pump'],
    p: ['Για μεγάλες οικογένειες ή σπίτια που θερμαίνονται με ρεύμα. Εδώ μετρά η τιμή της κιλοβατώρας στις μεγάλες κλίμακες, και από τις 500 kWh τον μήνα ανεβαίνει και η χρέωση ΥΚΩ. Προστίθενται τα προγράμματα της ΔΕΗ για μεγάλες καταναλώσεις και αντλία θερμότητας.', 'For large families or homes heated with electricity. What matters is the price per kWh in the upper bands, and above 500 kWh a month the YKO charge rises too. PPC’s plans for high usage and heat pumps are added.'] },
  { k: 'p-student', unit: 'electricity', cols: [50, 100, 150, 200, 250], sort: 150, dot: '#3b8ebb', only: (t) => !!t.cond?.includes('student'),
    t: ['Φοιτητές', 'Students'], h: ['Φοιτητικά προγράμματα', 'Student plans'],
    p: ['Προγράμματα που δίνονται μόνο σε φοιτητές, με δικαιολογητικά. Συγκρίνετέ τα και με το «Μικρό σπίτι», γιατί ένα απλό μπλε μπορεί να βγαίνει φθηνότερο.', 'Plans offered only to students, with proof of status. Compare them with “Small home” too, as an ordinary blue plan can work out cheaper.'] },
  { k: 'p-pv', unit: 'electricity', cols: [100, 200, 300, 400, 500], sort: 200, dot: '#3b8ebb', only: (t) => !!t.cond?.includes('pv'),
    t: ['Με Φ/Β', 'With solar'], h: ['Σπίτι με φωτοβολταϊκά και μπαταρία', 'Home with solar panels and a battery'],
    p: ['Προγράμματα που απευθύνονται σε σπίτια με φωτοβολταϊκά. Γράψτε τις kWh που παίρνετε από το δίκτυο, όχι τη συνολική κατανάλωση. Μέχρι τώρα βρέθηκε ένας πάροχος με τέτοιο πρόγραμμα.', 'Plans aimed at homes with solar panels. Enter the kWh you draw from the grid, not your total usage. So far one supplier was found with such a plan.'] },
  { k: 'p-both', unit: 'both', cols: [3000, 6000, 9000, 12000, 15000], sort: 9000, dot: '#3b8ebb',
    t: ['Ρεύμα + αέριο', 'Power + gas'], h: ['Ρεύμα και αέριο από τον ίδιο πάροχο', 'Power and gas from the same supplier'],
    p: ['Το συνολικό κόστος του έτους αν πάρετε και τα δύο από έναν πάροχο: το φθηνότερο πρόγραμμα ρεύματος και το φθηνότερο αερίου του, με την έκπτωση συνδυασμού όπου υπάρχει. Οι στήλες είναι οι kWh αερίου τον χρόνο.', 'The total yearly cost if you take both from one supplier: its cheapest power plan plus its cheapest gas plan, with the bundle discount where there is one. The columns are gas kWh per year.'] },
  { k: 'p-cook', unit: 'gas', cols: [500, 1000, 1500, 2000, 3000], sort: 1000, dot: '#3b8ebb',
    t: ['Αέριο κουζίνας', 'Gas cooking'], h: ['Αέριο χωρίς θέρμανση', 'Gas without heating'],
    p: ['Αέριο μόνο για μαγείρεμα και ζεστό νερό. Οι kWh είναι λίγες, άρα μετρά κυρίως το πάγιο. Ο ειδικός φόρος κατανάλωσης υπολογίζεται με τον συντελεστή που ισχύει για χρήση εκτός θέρμανσης.', 'Gas only for cooking and hot water. Usage is low, so the fixed fee matters most. Excise duty uses the rate for non-heating use.'] },
];
const special = (t: Tariff) => !!t.cond?.some((c) => c === 'student' || c === 'pv');
/** Ένα πρόγραμμα ανά πάροχο (το φθηνότερο στις v.sort kWh) και τα ειδικά του προφίλ. */
export function pick(list: Tariff[], p: Profile, v: View): Tariff[] {
  const key = (t: Tariff) => total(t, v.sort, v) ?? Infinity;
  const f = list.filter((t) => t.cat !== 'orange' && (v.dual === 'all' ? p.unit === 'gas' || !t.dual : (v.dual === 'dual') === !!t.dual) && (p.unit !== 'gas' || t.heat !== 'central'));
  if (p.only) return f.filter(p.only).sort((a, b) => key(a) - key(b) || 0);
  const by = new Map<string, Tariff>();
  for (const t of f) {
    if (special(t) || key(t) === Infinity) continue;
    const o = by.get(t.provider);
    if (!o || (!!o.check === !!t.check ? key(t) < key(o) : !!o.check)) by.set(t.provider, t);
  }
  return [...new Set([...by.values(), ...f.filter((t) => p.special?.(t) && key(t) < Infinity)])].sort((a, b) => key(a) - key(b));
}
/** Πίνακας «Ρεύμα + αέριο»: €/έτος ανά πάροχο. vE = ρεύμα (vE.sort kWh/μήνα), vG = αέριο. */
export function comboHtml(power: Tariff[], gas: Tariff[], vE: View, vG: View, cols: number[]) {
  const el = vE.el, L = (a: string, b: string) => (el ? a : b), ok = (t: Tariff) => !t.check && !special(t) && t.cat !== 'orange' && t.heat !== 'central';
  const min = (l: Tariff[], kwh: number, v: View) => l.filter(ok).map((t) => ({ t, c: total(t, kwh, v) })).filter((x) => x.c !== null).sort((a, b) => a.c! - b.c!)[0] as { t: Tariff; c: number } | undefined;
  const rows = [...new Set(gas.map((t) => t.provider))].map((p) => ({ p, e: min(power.filter((t) => t.provider === p), vE.sort, vE), g: min(gas.filter((t) => t.provider === p), vG.sort, vG) })).filter((r) => r.e && r.g)
    .map((r) => ({ ...r, c: cols.map((q) => r.e!.c * 12 + total(r.g!.t, q, vG)!), s: r.e!.c * 12 + r.g!.c })).sort((a, b) => a.s - b.s);
  const mins = cols.map((_, i) => Math.min(...rows.map((r) => r.c[i])));
  return `<thead><tr><th scope="col">${L('Πάροχος και προγράμματα', 'Supplier and plans')}</th><th scope="col" class="n">${L('Ρεύμα €/έτος', 'Power €/year')}</th>${cols.map((q) => `<th scope="col" class="n" aria-sort="${q === vG.sort ? 'ascending' : 'none'}"><button type="button" data-sort="${q}">${kwhs(q, el)} kWh${q === vG.sort ? ' ▲' : ''}</button></th>`).join('')}</tr></thead><tbody>` +
    rows.map((r) => `<tr><th scope="row"><span class="tr-p">${esc(r.p)}</span>${r.g!.t.dual ? `<i class="tr-tag dual">${L('έκπτωση συνδυασμού', 'bundle discount')}</i>` : ''}<small>${L('Ρεύμα', 'Power')}: ${esc(r.e!.t.name)}</small><small>${L('Αέριο', 'Gas')}: ${esc(r.g!.t.name)}</small></th><td class="n">${money(r.e!.c * 12, el)}</td>${r.c.map((c, i) => `<td class="n${c === mins[i] ? ' win' : ''}">${money(c, el)}</td>`).join('')}</tr>`).join('') + '</tbody>';
}
