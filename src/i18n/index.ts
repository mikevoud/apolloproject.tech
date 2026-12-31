// ─────────────────────────────────────────────────────────────
//  Γλώσσες: Ελληνικά στο /, Αγγλικά στο /en/
// ─────────────────────────────────────────────────────────────
export const LANGS = ['el', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export type T = { el: string; en: string };

/** Για getStaticPaths: δίνει τις δύο εκδοχές κάθε σελίδας ([...lang] = undefined → el, 'en' → en). */
export const langPaths = () => [{ params: { lang: undefined } }, { params: { lang: 'en' } }];
export const toLang = (p: string | undefined): Lang => (p === 'en' ? 'en' : 'el');

/** Διαδρομή σε συγκεκριμένη γλώσσα: url('en', '/calculator/') → '/en/calculator/' */
export function url(lang: Lang, path = '/'): string {
  const p = path.startsWith('/') ? path : '/' + path;
  return lang === 'en' ? ('/en' + p).replace(/\/+$/, '/') : p;
}

/** Η ίδια σελίδα στην άλλη γλώσσα. */
export function swapLang(pathname: string, to: Lang): string {
  const clean = pathname.replace(/^\/en(?=\/|$)/, '') || '/';
  return url(to, clean);
}

/** Κείμενα του περιβάλλοντος (μενού, κουμπιά). Πρόσθεσε κλειδιά εδώ. */
export const UI = {
  siteTagline: { el: 'Αυτόνομο φωτοβολταϊκό, βήμα προς βήμα', en: 'An off-grid solar build, step by step' },
  home: { el: 'Αρχική', en: 'Home' },
  menu: { el: 'Μενού', en: 'Menu' },
  guides: { el: 'Οδηγοί', en: 'Guides' },
  allGuides: { el: 'Όλοι οι οδηγοί', en: 'All guides' },
  myProject: { el: 'Το έργο μου', en: 'My build' },
  shop: { el: 'Κατάστημα', en: 'Shop' },
  components: { el: 'Εξαρτήματα συστήματος', en: 'System components' },
  pvgis: { el: 'Υπολογιστής παραγωγής PVGIS', en: 'PVGIS production calculator' },
  design: { el: 'Σχεδιασμός συστήματος', en: 'System design' },
  mppt: { el: 'Επιλογή ρυθμιστή MPPT', en: 'MPPT selector' },
  panels: { el: 'Σύγκριση πάνελ', en: 'Panel comparison' },
  battery: { el: 'Μέγεθος μπαταρίας', en: 'Battery sizing' },
  cables: { el: 'Διατομή καλωδίου', en: 'Cable size' },
  payback: { el: 'Απόσβεση', en: 'Payback' },
  calculator: { el: 'Υπολογιστής σκιάσεων & παραγωγής', en: 'Shade & production calculator' },
  apolloLive: { el: 'apolloproject live', en: 'apolloproject live' },
  drawings: { el: 'Σχέδια συστήματος', en: 'System drawings' },
  sysSettings: { el: 'Ρυθμίσεις συστήματος', en: 'System settings' },
  sunCat: { el: 'Ο ήλιος της Ελλάδας', en: 'Sunshine in Greece' },
  powerS: { el: 'Apollo Power_S', en: 'Apollo Power_S' },
  weather: { el: 'Μετεωρολογικός σταθμός', en: 'Weather station' },
  thermostat: { el: 'Διαφορικός Θερμοστάτης', en: 'Differential thermostat' },
  sitemap: { el: 'Χάρτης ιστότοπου', en: 'Site map' },
  contact: { el: 'Επικοινωνία', en: 'Contact' },
  pvMount: { el: 'Βάση φωτοβολταϊκού', en: 'PV mounting base' },
  shelly: { el: 'Ενσωμάτωση Shelly', en: 'Shelly integration' },
  youtube: { el: 'Κανάλι YouTube', en: 'YouTube channel' },
  systemLive: { el: 'Το σύστημά μου live', en: 'My system live' },
  greeceSun: { el: 'Ο ήλιος της Ελλάδας σήμερα', en: 'Greece sunshine today' },
  greeceLive: { el: 'Ενέργεια Ελλάδας live', en: 'Greece energy live' },
  greeceCat: { el: 'Ενέργεια στην Ελλάδα', en: 'Energy in Greece' },
  europeCat: { el: 'Ενέργεια στην Ευρώπη', en: 'Energy in Europe' },
  providers: { el: 'Σύγκριση προγραμμάτων ενέργειας', en: 'Energy plan comparison' },
  darkMode: { el: 'Σκοτεινό θέμα', en: 'Dark mode' },
  switchLang: { el: 'English', en: 'Ελληνικά' },
  switchLangLabel: { el: 'Read this page in English', en: 'Διαβάστε τη σελίδα στα Ελληνικά' },
  scope: { el: 'Πεδίο εργασιών', en: 'Scope of work' },
  steps: { el: 'Βήματα εργασίας', en: 'Work steps' },
  materials: { el: 'Υλικά', en: 'Materials' },
  notes: { el: 'Τεχνικές σημειώσεις', en: 'Engineering notes' },
  stage: { el: 'Στάδιο', en: 'Stage' },
  prev: { el: 'Προηγούμενο', en: 'Previous' },
  next: { el: 'Επόμενο', en: 'Next' },
  buildStages: { el: 'Στάδια κατασκευής', en: 'Build stages' },
  datasheet: { el: 'Τεχνικό φυλλάδιο (PDF)', en: 'Data sheet (PDF)' },
  manual: { el: 'Εγχειρίδιο (PDF)', en: 'Manual (PDF)' },
  video: { el: 'Βίντεο', en: 'Video' },
  whereToBuy: { el: 'Πού θα το βρείτε', en: 'Where to buy' },
  planned: { el: 'Μελλοντική αναβάθμιση', en: 'Planned upgrade' },
  installed: { el: 'Στο σύστημα', en: 'Installed' },
  buy: { el: 'Αγορά', en: 'Buy' },
  outOfStock: { el: 'Μη διαθέσιμο', en: 'Out of stock' },
  partners: { el: 'Συνεργάτες', en: 'Partners' },
  sponsored: { el: 'Χορηγούμενο', en: 'Sponsored' },
  open: { el: 'Άνοιγμα', en: 'Open' },
  tools: { el: 'Εργαλεία για σχεδιασμό', en: 'Design tools' },
  readMore: { el: 'Διαβάστε', en: 'Read' },
  noGuidesYet: { el: 'Οι πρώτοι γραπτοί οδηγοί ετοιμάζονται. Μέχρι τότε, ξεκινήστε από τα εργαλεία και τα στάδια του έργου.', en: 'The first written guides are on the way. Meanwhile, start with the tools and the build stages.' },
  disclaimer: { el: 'Είμαι ερασιτέχνης τεχνικός και ό,τι κάνω γίνεται με δική μου ευθύνη. Μην το δοκιμάσετε στο σπίτι σας χωρίς αδειούχο ηλεκτρολόγο.', en: 'I am an amateur and everything here is done at my own risk. Do not try this at home without a licensed electrician.' },
  footerPaean: { el: 'Ο παιάνας προς τον Απόλλωνα είναι αρχαίο ελληνικό λυρικό άσμα ευχαριστίας, θριάμβου ή θεραπείας.', en: 'A paean to Apollo is an ancient Greek song of thanksgiving, triumph or healing.' },
  footerWiki: { el: 'Ο Παιάνας στη Wikipedia', en: 'Paean on Wikipedia' },
} satisfies Record<string, T>;

export const t = (lang: Lang, key: keyof typeof UI) => UI[key][lang];
export const tr = (lang: Lang, v: T | undefined | null) => (v ? v[lang] || v.el : '');
