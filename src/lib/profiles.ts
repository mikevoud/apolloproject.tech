/* Στρατηγικές εξοικονόμησης (σελίδα /providers/, ομάδα στο αριστερό μενού). sim: ωριαία προσομοίωση στο StrategyPanel.astro. Οι υπόλοιπες: για κάθε πάροχο το πρόγραμμά του που βγαίνει φθηνότερο στο προφίλ, συν όσα έχουν ειδικούς όρους γι' αυτό (special). */
import { best, esc, kwhs, money, total, type Tariff, type View } from './tariffs';
export interface Profile {
  k: string; unit: 'electricity' | 'gas' | 'both'; cols: number[]; sort: number; night?: number; dot: string;
  only?: (t: Tariff) => boolean; special?: (t: Tariff) => boolean;
  /** Υπολογίζεται με το StrategyPanel.astro αντί για πίνακα προγραμμάτων. */ sim?: boolean;
  /** Μενού, τίτλος, περιγραφή, βήματα (el, en). */ t: [string, string]; h: [string, string]; p: [string, string]; s: [string, string][];
}
const HOURS: [string, string] = ['Οι ώρες μειωμένης χρέωσης είναι 02:00–05:00 και 12:00–15:00 από Νοέμβριο έως Μάρτιο, 02:00–04:00 και 11:00–15:00 από Απρίλιο έως Οκτώβριο.', 'Reduced-rate hours are 02:00–05:00 and 12:00–15:00 from November to March, 02:00–04:00 and 11:00–15:00 from April to October.'];
export const PROFILES: Profile[] = [
  { k: 'p-pv', sim: true, unit: 'electricity', cols: [300], sort: 300, dot: '#ff7420',
    t: ['Φ/Β + μπαταρία', 'Solar + battery'], h: ['Φωτοβολταϊκά, μπαταρία και δωρεάν ώρες', 'Solar panels, a battery and free hours'],
    p: ['Ο ήλιος καλύπτει το σπίτι και γεμίζει τη μπαταρία. Ό,τι λείπει το παίρνετε από το δίκτυο στο τρίωρο που το ρεύμα είναι δωρεάν ή πολύ φθηνό, και τις υπόλοιπες ώρες ζείτε από τη μπαταρία.', 'The sun covers the home and fills the battery. Whatever is missing comes from the grid in the 3 hours when power is free or very cheap, and the battery covers the rest of the day.'],
    s: [['Πρόγραμμα με δωρεάν ώρες: το Happy Hour Home του ΗΡΩΝ μηδενίζει την προμήθεια στις 3 φθηνότερες συνεχόμενες ώρες μεταξύ 10:00 και 22:00.', 'A plan with free hours: HERON’s Happy Hour Home charges no supply in the 3 cheapest consecutive hours between 10:00 and 22:00.'], ['Ο μετατροπέας φορτίζει από το δίκτυο μόνο σε αυτό το τρίωρο. Ο πάροχος ανακοινώνει τις ώρες από την προηγούμενη ημέρα.', 'The inverter charges from the grid only in those 3 hours. The supplier announces them the day before.'], ['Τις άλλες ώρες το σπίτι δουλεύει από ήλιο και μπαταρία. Για όσο ρεύμα παίρνετε μέσα στο τρίωρο πληρώνετε μόνο ρυθμιζόμενες και φόρους.', 'The rest of the day the home runs on sun and battery. For power drawn in the 3 hours you pay only regulated charges and taxes.'], ['Πριν ξεκινήσετε, ρωτήστε τον πάροχο αν δέχεται παροχή με Φ/Β και μπαταρία, και τον ΔΕΔΔΗΕ για τη σύνδεση.', 'Before you start, ask the supplier whether it accepts a supply with panels and a battery, and DEDDIE about the connection.']] },
  { k: 'p-batt', sim: true, unit: 'electricity', cols: [300], sort: 300, dot: '#ff7420',
    t: ['Μόνο μπαταρία', 'Battery only'], h: ['Μπαταρία που γεμίζει στις δωρεάν ώρες', 'A battery that fills in the free hours'],
    p: ['Χωρίς φωτοβολταϊκά: η μπαταρία γεμίζει στο δωρεάν τρίωρο και το σπίτι βγαίνει από το δίκτυο μέχρι το επόμενο.', 'No solar panels: the battery fills in the free 3 hours and the home leaves the grid until the next ones.'],
    s: [['Η μπαταρία πρέπει να χωρά περίπου την κατανάλωση μιας ημέρας. Ο πίνακας «Πόση μπαταρία χρειάζεται» δείχνει το κόστος για κάθε μέγεθος.', 'The battery should hold about one day of usage. The “How much battery you need” table shows the cost for each size.'], ['Η φόρτιση πρέπει να τελειώνει μέσα στο τρίωρο, άρα μετρά και η ισχύς του φορτιστή.', 'Charging has to finish within the 3 hours, so charger power matters too.'], ['Τις εργάσιμες, κάποιες μεσημεριανές ώρες είναι ώρες αιχμής του δικτύου και χρεώνεται διανομή. Βάλτε τη φόρτιση πρώτα στις ώρες του τριώρου που δεν είναι αιχμή.', 'On working days some midday hours are network peak hours and carry distribution charges. Charge first in the free hours that are not peak.'], ['Συγκρίνετε το κέρδος του έτους με το κόστος της μπαταρίας πριν αγοράσετε.', 'Compare the yearly saving with the cost of the battery before you buy.']] },
  { k: 'p-shift', sim: true, unit: 'electricity', cols: [300], sort: 300, dot: '#ff7420',
    t: ['Δωρεάν ώρες', 'Free hours'], h: ['Συσκευές στις δωρεάν ώρες, χωρίς εξοπλισμό', 'Appliances in the free hours, no equipment'],
    p: ['Με έξυπνο μετρητή, βάλτε θερμοσίφωνα, πλυντήρια, στεγνωτήριο και κλιματισμό να δουλεύουν στο φθηνότερο τρίωρο της ημέρας.', 'With a smart meter, run the water heater, washing, dryer and air conditioning in the cheapest 3 hours of the day.'],
    s: [['Ξεκινήστε από τον θερμοσίφωνα και τα πλυντήρια: χρονοδιακόπτης ή έξυπνη πρίζα αρκεί.', 'Start with the water heater and washing: a timer or smart plug is enough.'], ['Κρατήστε χαμηλή την ισχύ τα βράδια των εργάσιμων. Εκεί μετριέται η χρέωση μεταφοράς.', 'Keep power low on working-day evenings. That is when the transmission charge is measured.'], ['Μετακινήστε τη μπάρα «Κατανάλωση που μεταφέρεται» για να δείτε από πού και πέρα αξίζει.', 'Move the “Usage you can move” slider to see where it starts to pay off.']] },
  { k: 'p-ev', sim: true, unit: 'electricity', cols: [500], sort: 500, dot: '#ff7420',
    t: ['Αυτοκίνητο', 'Electric car'], h: ['Φόρτιση αυτοκινήτου στις φθηνές ώρες', 'Car charging in the cheap hours'],
    p: ['Η φόρτιση είναι η πιο εύκολη κατανάλωση για μεταφορά. Συγκρίνονται δύο δρόμοι: φόρτιση στο φθηνότερο τρίωρο με πορτοκαλί πρόγραμμα, ή διζωνικός μετρητής και νυχτερινή τιμή.', 'Charging is the easiest usage to move. Two routes are compared: charging in the cheapest 3 hours with an orange plan, or a dual-zone meter and a night price.'],
    s: [['Αν το αυτοκίνητο είναι στο σπίτι το μεσημέρι, προγραμματίστε τη φόρτιση στο φθηνό τρίωρο.', 'If the car is at home at midday, schedule charging in the cheap 3 hours.'], ['Αν λείπει το μεσημέρι, δείτε τη γραμμή με το διζωνικό πρόγραμμα.', 'If it is away at midday, look at the dual-zone plan row.'], ['Μη φορτίζετε μόλις γυρίσετε το απόγευμα: τότε η τιμή και οι χρεώσεις ισχύος είναι οι υψηλότερες.', 'Do not charge as soon as you get home in the evening: price and power charges are highest then.']] },
  { k: 'p-night', unit: 'electricity', cols: [200, 300, 400, 500, 600], sort: 300, night: 40, dot: '#3b8ebb', special: (t) => t.night !== undefined,
    t: ['Νυχτερινό', 'Night rate'], h: ['Μεταφορά στις ώρες μειωμένης χρέωσης', 'Move usage to reduced-rate hours'],
    p: [`Για σπίτια με διζωνικό μετρητή. ${HOURS[0]} Όπου δεν βρέθηκε χωριστή νυχτερινή τιμή, υπολογίζεται η τιμή ημέρας όλο το 24ωρο.`, `For homes with a dual-zone meter. ${HOURS[1]} Where no separate night price was found, the day price is used around the clock.`],
    s: [['Βάλτε θερμοσίφωνα, πλυντήρια και θέρμανση στις μεσημεριανές ώρες μειωμένης χρέωσης, όχι μόνο τη νύχτα.', 'Run the water heater, washing and heating in the midday reduced-rate hours, not only at night.'], ['Μετακινήστε τη μπάρα «Σε ώρες νυχτερινού»: με μικρό μερίδιο, ένα απλό μπλε μπορεί να βγαίνει φθηνότερο.', 'Move the “In reduced-rate hours” slider: with a small share, a plain blue plan can be cheaper.'], ['Διαλέξτε πρόγραμμα με χωριστή νυχτερινή τιμή. Τα υπόλοιπα χρεώνουν το ίδιο όλο το 24ωρο.', 'Pick a plan with a separate night price. The others charge the same around the clock.']] },
  { k: 'p-both', unit: 'both', cols: [3000, 6000, 9000, 12000, 15000], sort: 9000, dot: '#3b8ebb',
    t: ['Ρεύμα + αέριο', 'Power + gas'], h: ['Ένας πάροχος ή δύο;', 'One supplier or two?'],
    p: ['Το κόστος του έτους αν πάρετε και τα δύο από έναν πάροχο, με την έκπτωση συνδυασμού όπου υπάρχει. Οι στήλες είναι οι kWh αερίου τον χρόνο.', 'The yearly cost if you take both from one supplier, with the bundle discount where there is one. The columns are gas kWh per year.'],
    s: [['Δείτε πρώτα τη γραμμή «Δύο πάροχοι»: μερικές φορές ο συνδυασμός δεν είναι ο φθηνότερος.', 'Check the “Two suppliers” line first: sometimes the bundle is not the cheapest.'], ['Βάλτε τη δική σας κατανάλωση και στα δύο, γιατί η σειρά αλλάζει.', 'Enter your own usage for both, because the ranking changes.'], ['Αν αλλάξετε μόνο το ένα αργότερα, η έκπτωση συνδυασμού μπορεί να χαθεί.', 'If you switch only one later, you may lose the bundle discount.']] },
  { k: 'p-large', unit: 'electricity', cols: [600, 800, 1000, 1200, 1500], sort: 800, dot: '#3b8ebb', special: (t) => ['dei-maxima', 'dei-heatpump'].includes(t.id),
    t: ['Μεγάλο σπίτι', 'Large home'], h: ['Μεγάλη κατανάλωση ή αντλία θερμότητας', 'High usage or heat pump'],
    p: ['Για μεγάλες οικογένειες ή σπίτια που θερμαίνονται με ρεύμα. Προστίθενται τα προγράμματα της ΔΕΗ για μεγάλες καταναλώσεις και αντλία θερμότητας.', 'For large families or homes heated with electricity. PPC’s plans for high usage and heat pumps are added.'],
    s: [['Κοιτάξτε την τιμή της κιλοβατώρας στις μεγάλες κλίμακες, όχι το πάγιο.', 'Look at the price per kWh in the upper bands, not the fee.'], ['Από τις 500 kWh τον μήνα ανεβαίνει και η χρέωση ΥΚΩ: κάθε kWh που γλιτώνετε εκεί αξίζει περισσότερο.', 'Above 500 kWh a month the YKO charge rises too: each kWh saved there is worth more.'], ['Δείτε και τις στρατηγικές με μπαταρία ή δωρεάν ώρες με τη δική σας κατανάλωση.', 'Also try the battery and free-hours strategies with your own usage.']] },
  { k: 'p-small', unit: 'electricity', cols: [50, 100, 150, 200, 250], sort: 150, dot: '#3b8ebb',
    t: ['Μικρό σπίτι', 'Small home'], h: ['Μικρή κατανάλωση ή εξοχικό: μηδενικό πάγιο', 'Low usage or holiday home: no fixed fee'],
    p: ['Για ένα άτομο, γκαρσονιέρα ή σπίτι που μένει κλειστό πολλούς μήνες.', 'For one person, a studio or a home that stays closed for months.'],
    s: [['Προτιμήστε μηδενικό ή χαμηλό πάγιο, ακόμη κι αν η κιλοβατώρα είναι ακριβότερη.', 'Prefer no fee or a low one, even if the kWh is dearer.'], ['Για εξοχικό, κοιτάξτε τη στήλη 50 kWh: δείχνει τους μήνες που είναι κλειστό.', 'For a holiday home, look at the 50 kWh column: it shows the months it is closed.'], ['Ελέγξτε τη διάρκεια δέσμευσης πριν υπογράψετε.', 'Check the contract length before you sign.']] },
  { k: 'p-student', unit: 'electricity', cols: [50, 100, 150, 200, 250], sort: 150, dot: '#3b8ebb', only: (t) => !!t.cond?.includes('student'),
    t: ['Φοιτητές', 'Students'], h: ['Φοιτητικό ή απλό πρόγραμμα;', 'Student or ordinary plan?'],
    p: ['Προγράμματα που δίνονται μόνο σε φοιτητές, με δικαιολογητικά.', 'Plans offered only to students, with proof of status.'],
    s: [['Συγκρίνετε με το φθηνότερο μπλε: η γραμμή κάτω από τα βήματα δείχνει ποιο κερδίζει.', 'Compare with the cheapest blue plan: the line below shows which one wins.'], ['Αν συγκατοικείτε, βάλτε την κατανάλωση όλου του σπιτιού.', 'If you share a flat, enter the usage of the whole home.']] },
  { k: 'p-cook', unit: 'gas', cols: [500, 1000, 1500, 2000, 3000], sort: 1000, dot: '#3b8ebb',
    t: ['Αέριο κουζίνας', 'Gas cooking'], h: ['Αέριο χωρίς θέρμανση: χαμηλό πάγιο', 'Gas without heating: low fee'],
    p: ['Αέριο μόνο για μαγείρεμα και ζεστό νερό. Ο ειδικός φόρος κατανάλωσης υπολογίζεται με τον συντελεστή για χρήση εκτός θέρμανσης.', 'Gas only for cooking and hot water. Excise duty uses the rate for non-heating use.'],
    s: [['Οι kWh είναι λίγες, άρα διαλέξτε με βάση το πάγιο.', 'Usage is low, so choose by the fixed fee.'], ['Αν έχετε και ρεύμα στον ίδιο πάροχο, δείτε τις εγγραφές «ρεύμα + αέριο».', 'If you have power from the same supplier, see the “power + gas” entries.']] },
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
    if (!o || key(t) < key(o)) by.set(t.provider, t);
  }
  return [...new Set([...by.values(), ...f.filter((t) => p.special?.(t) && key(t) < Infinity)])].sort((a, b) => key(a) - key(b));
}
/** Μία πρόταση με το κέρδος της στρατηγικής. Ρεύμα: απέναντι στο πράσινο της ΔΕΗ (φοιτητικά: στο φθηνότερο μπλε). Αέριο: απέναντι στο μεσαίο πρόγραμμα. v.full = false: μόνο προμήθεια. */
export function saveHtml(p: Profile, list: Tariff[], all: Tariff[], v: View): string {
  const L = (a: string, b: string) => (v.el ? a : b), y = (c: number) => (v.gas ? c : c * 12), nm = (t: Tariff) => `${esc(t.provider)} ${esc(t.name)}`, plain: View = { ...v, night: undefined, any: false, use: v.use && { ...v.use, night: undefined } };
  const A = list.map((t) => ({ t, c: total(t, v.sort, v) })).filter((x) => x.c !== null).sort((a, b) => a.c! - b.c!) as { t: Tariff; c: number }[]; if (!A.length) return '';
  const g1 = all.find((t) => t.id === 'dei-g1'), b = p.only ? best(all.filter((t) => t.cat === 'blue' && !t.dual), v.sort, plain) : null;
  const ref = p.only ? b && { n: L(`το φθηνότερο μπλε (${nm(b.t)})`, `the cheapest blue plan (${nm(b.t)})`), c: b.c } : v.gas ? { n: L('το μεσαίο πρόγραμμα της λίστας', 'the middle plan of the list'), c: A[A.length >> 1].c } : g1 && { n: L('το πράσινο της ΔΕΗ (Γ1)', 'PPC’s green plan (G1)'), c: total(g1, v.sort, plain)! };
  if (!ref) return ''; const d = y(ref.c) - y(A[0].c), M = (x: number) => money(x, v.el);
  return L(`<b>${nm(A[0].t)}</b>: ${M(y(A[0].c))} € τον χρόνο. Με ${ref.n}: ${M(y(ref.c))} €. ${d >= 0 ? `<b>Κέρδος ${M(d)} € τον χρόνο.</b>` : `<b>Το δεύτερο βγαίνει φθηνότερο κατά ${M(-d)} €.</b>`}`, `<b>${nm(A[0].t)}</b>: €${M(y(A[0].c))} a year. With ${ref.n}: €${M(y(ref.c))}. ${d >= 0 ? `<b>You save €${M(d)} a year.</b>` : `<b>The second is cheaper by €${M(-d)}.</b>`}`);
}
/** «Δύο πάροχοι»: το φθηνότερο ρεύμα και το φθηνότερο αέριο χωριστά, απέναντι στον φθηνότερο ενιαίο πάροχο. */
export function splitHtml(power: Tariff[], gas: Tariff[], vE: View, vG: View): string {
  const L = (a: string, b: string) => (vE.el ? a : b), ok = (t: Tariff) => !special(t) && t.cat !== 'orange' && t.heat !== 'central', M = (x: number) => money(x, vE.el), nm = (t: Tariff) => `${esc(t.provider)} ${esc(t.name)}`;
  const c = (l: Tariff[], v: View, f: (t: Tariff) => boolean, k = 1) => l.filter((t) => ok(t) && f(t)).map((t) => ({ t, c: (total(t, v.sort, v) ?? Infinity) * k })).sort((a, b) => a.c - b.c)[0];
  const e = c(power, vE, (t) => !t.dual, 12), g = c(gas, vG, (t) => !t.dual), one = Math.min(...[...new Set(gas.map((t) => t.provider))].map((p) => { const x = c(power, vE, (t) => t.provider === p, 12), z = c(gas, vG, (t) => t.provider === p); return x && z ? x.c + z.c : Infinity; }));
  if (!e || !g || one === Infinity) return ''; const two = e.c + g.c, d = one - two;
  return L(`<b>Δύο πάροχοι</b>: ${nm(e.t)} για ρεύμα και ${nm(g.t)} για αέριο, ${M(two)} € τον χρόνο. Ο φθηνότερος ενιαίος πάροχος: ${M(one)} €. <b>${d > 0 ? `Χωριστά κερδίζετε ${M(d)} €.` : `Με έναν πάροχο κερδίζετε ${M(-d)} €.`}</b>`, `<b>Two suppliers</b>: ${nm(e.t)} for power and ${nm(g.t)} for gas, €${M(two)} a year. The cheapest single supplier: €${M(one)}. <b>${d > 0 ? `Separate suppliers save €${M(d)}.` : `One supplier saves €${M(-d)}.`}</b>`);
}
/** Πίνακας «Ρεύμα + αέριο»: €/έτος ανά πάροχο. vE = ρεύμα (vE.sort kWh/μήνα), vG = αέριο. */
export function comboHtml(power: Tariff[], gas: Tariff[], vE: View, vG: View, cols: number[]) {
  const el = vE.el, L = (a: string, b: string) => (el ? a : b), ok = (t: Tariff) => !special(t) && t.cat !== 'orange' && t.heat !== 'central';
  const min = (l: Tariff[], kwh: number, v: View) => l.filter(ok).map((t) => ({ t, c: total(t, kwh, v) })).filter((x) => x.c !== null).sort((a, b) => a.c! - b.c!)[0] as { t: Tariff; c: number } | undefined;
  const rows = [...new Set(gas.map((t) => t.provider))].map((p) => ({ p, e: min(power.filter((t) => t.provider === p), vE.sort, vE), g: min(gas.filter((t) => t.provider === p), vG.sort, vG) })).filter((r) => r.e && r.g)
    .map((r) => ({ ...r, c: cols.map((q) => r.e!.c * 12 + total(r.g!.t, q, vG)!), s: r.e!.c * 12 + r.g!.c })).sort((a, b) => a.s - b.s);
  const mins = cols.map((_, i) => Math.min(...rows.map((r) => r.c[i])));
  return `<thead><tr><th scope="col">${L('Πάροχος και προγράμματα', 'Supplier and plans')}</th><th scope="col" class="n">${L('Ρεύμα €/έτος', 'Power €/year')}</th>${cols.map((q) => `<th scope="col" class="n" aria-sort="${q === vG.sort ? 'ascending' : 'none'}"><button type="button" data-sort="${q}">${kwhs(q, el)} kWh${q === vG.sort ? ' ▲' : ''}</button></th>`).join('')}</tr></thead><tbody>` +
    rows.map((r) => `<tr><th scope="row"><span class="tr-p">${esc(r.p)}</span>${r.g!.t.dual ? `<i class="tr-tag dual">${L('έκπτωση συνδυασμού', 'bundle discount')}</i>` : ''}<small>${L('Ρεύμα', 'Power')}: ${esc(r.e!.t.name)}</small><small>${L('Αέριο', 'Gas')}: ${esc(r.g!.t.name)}</small></th><td class="n">${money(r.e!.c * 12, el)}</td>${r.c.map((c, i) => `<td class="n${c === mins[i] ? ' win' : ''}">${money(c, el)}</td>`).join('')}</tr>`).join('') + '</tbody>';
}
