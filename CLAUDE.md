# apolloproject.tech – οδηγίες για αλλαγές

Δίγλωσσο (EL/EN) site για το αυτόνομο φωτοβολταϊκό του Mike Voudigaris. Χτίζεται με **Astro** (στατικές σελίδες) και ανεβαίνει στη **Vercel**.
Όλο το περιεχόμενο βρίσκεται σε αρχεία δεδομένων· τις περισσότερες αλλαγές τις κάνεις χωρίς να αγγίξεις κώδικα.

## Κανόνες
- **Χρώματα:** μόνο Victron μπλε `#235a99` (σκούρο `#16375e`) και πορτοκαλί `#ff7420`, sidebar `#3b8ebb`. Ορίζονται στο `src/styles/site.css` (`:root`).
- **ΧΩΡΙΣ λογική προόδου:** καμία μπάρα/ποσοστό/checkbox ολοκλήρωσης. Τα στάδια δείχνουν απλώς τα βήματα.
- **Γλώσσες:** Ελληνικά στο `/`, Αγγλικά στο `/en/`. Κάθε κείμενο είναι `{ "el": "...", "en": "..." }`.
- **Εικόνες:** στο Cloudinary (cloud `dt0szquq`). Στα δεδομένα βάζεις το πλήρες URL ή το public id (τοπικά αρχεία `/files/...` μένουν ως έχουν)· το `cld()` (`src/lib/cloudinary.ts`) προσθέτει `f_auto,q_auto` και μέγεθος.
- **Κατάστημα:** κρυφό. Ανάβει με `shopEnabled: true` στο `src/config/site.ts`.
- Οι live οθόνες στο `public/` (`apollo_live.html`, `greece_energy.html`, `greece_sun.html`) έχουν το ίδιο στυλ: σκούρο μπλε Victron, πορτοκαλί έμφαση, 1920×1080 που κλιμακώνεται.
- Το `package.json` έχει `"type": "module"`: οι συναρτήσεις στο `api/` γράφονται με `export default`, όχι `module.exports`.
- Πριν από commit: `npm run build` πρέπει να περνάει.

## Πού είναι τι
| Θέλω να αλλάξω… | Αρχείο |
|---|---|
| Ένα στάδιο του έργου (τίτλος, βήματα, σημειώσεις, φωτογραφίες, βίντεο) | `src/content/stages/<slug>.json` |
| Ένα εξάρτημα / προϊόν (περιγραφή, φωτογραφίες, datasheet, καταστήματα, τιμή) | `src/content/products/<slug>.json` |
| Νέος οδηγός | αντίγραψε το `src/content/guides/_template.md` σε `guides/el/<όνομα>.md` (+ `guides/en/<όνομα>.md`) |
| Κατηγορίες προϊόντων / φίλτρα | `src/data/categories.ts` |
| Σχέδια (στη σελίδα «Σχέδια συστήματος» το γραφικό `apollo_system.html`· τα σχέδια στον οδηγό system-drawings· `images` = σελίδες για το lightbox, `pdf` = σύνδεσμος PDF) | `src/data/diagrams.json` · `src/pages/[...lang]/drawings/index.astro` |
| Βάση φωτοβολταϊκού (τίτλος «Σε αναμονή...», στο κύριο μέρος η παρουσίαση `pv_mount_build.html`· σελίδες PDF στον οδηγό pv-mount-build) | δεδομένα `src/data/pv-mount.json` · σελίδα `src/pages/[...lang]/pv-mount/index.astro` · PDF/προεπισκοπήσεις `public/files/`, `public/files/previews/` |
| Ενσωμάτωση Shelly (τίτλος «Σε αναμονή...», στο κύριο μέρος το γραφικό `shelly_em.html`· συσκευές και PDF στον οδηγό shelly-energy-management) | δεδομένα `src/data/shelly.json` · σελίδα `src/pages/[...lang]/shelly/index.astro` · κοινό πλέγμα σελίδων PDF: `src/components/DocGallery.astro` |
| Σελίδα «Ο ήλιος της Ελλάδας» (dashboard στο κύριο μέρος, κάτω από την «Ενέργεια στην Ελλάδα») | `src/pages/[...lang]/sun/index.astro` |
| Apollo Power_S (τίτλος «Σε αναμονή...», παρουσίαση με βελάκια/πλήκτρα/swipe, `?play=1` αυτόματα, `#5` = διαφάνεια 5) | σελίδα `src/pages/[...lang]/powers/index.astro` · παρουσίαση `public/apollo_powers.html` (κείμενα στο HTML, υλικά/κόστος στο `BOM`, σύγκριση στο `CMP`, ντόνατ στο `DON`) · εικόνες `public/files/powers/` |
| Οδηγοί με κινούμενα γραφικά: βάση πάνελ · Shelly / Load Manager · πολυγραμμικό σε κίνηση | `src/content/guides/{el,en}/{pv-mount-build,shelly-energy-management,system-drawings}.md` (τα γραφικά είναι στις κατηγορίες· ο οδηγός έχει κείμενο + `extras`) · γραφικά `public/pv_mount_build.html`, `public/shelly_em.html`, `public/apollo_system.html` · κοινός μηχανισμός (βελάκια, πλήκτρα, swipe, αυτόματα, κινήσεις `.a`): `public/js/apollo-deck.js`, `public/css/apollo-deck.css` |
| Κινήσεις εμφάνισης σε όλο το site (κάρτες που «ανεβαίνουν» στο scroll) | script στο τέλος του `src/layouts/Base.astro` · στυλ `.rv` στο `src/styles/site.css` |
| Μετεωρολογικός σταθμός (έργο «Μετεωρολογικός σταθμός και μέτρηση ηλιακής ακτινοβολίας»· τίτλος «Σε αναμονή...», κινούμενη παρουσίαση) | σελίδα `src/pages/[...lang]/weather/index.astro` · παρουσίαση `public/weather_station.html` (αγγλικά με `data-en` / `data-t-en`) · ελεγκτής, αισθητήρες, κατάσταση, αλλαγές: `public/data/weather-station.json` · watchdog (Κυρ. & Τετ. 19:17) τα ενημερώνει από το έγγραφο `weather-station/spec.md` του claude.ai Project |
| Γραφικό/παρουσίαση στο κύριο μέρος μιας κατηγορίας (Shelly, Βάση, Σχέδια, Power_S, Μετεωρολογικός) | `src/components/EmbedDeck.astro` (στα αγγλικά φορτώνει `?lang=en`) |
| Υλικό των κατηγοριών μέσα στους οδηγούς (συσκευές Shelly, PDF Shelly, PDF βάσης, σχέδια/διαγράμματα) | frontmatter `extras: [shelly-devices, shelly-pdf, pvmount-pdf, drawings]` στον οδηγό · `src/components/GuideExtras.astro` |
| Αγγλικά στις αυτόνομες οθόνες (`?lang=en`, από το κουμπί γλώσσας μέσω των σελίδων `/en/`) | μηχανισμός `public/js/page-i18n.js` · λεξικό κάθε σελίδας `public/i18n/<σελίδα>.en.js` (ελληνική φράση → αγγλική· νέο ελληνικό κείμενο = νέα γραμμή εκεί) · `apollo_live.html` έχει δικό του `TX` |
| Φόρμα επικοινωνίας (μενού «Επικοινωνία»· μηνύματα στο email μέσω Resend· spam: κρυφό πεδίο, ≥3΄΄, 5/ώρα ανά IP) | σελίδα `src/pages/[...lang]/contact/index.astro` · API `api/contact.js` (env `RESEND_API_KEY`, προαιρετικά `CONTACT_TO`, `CONTACT_FROM`) · email στο footer: `SITE.email` |
| Χάρτης ιστότοπου (μενού, κάτω από το Κανάλι YouTube) | `src/pages/[...lang]/sitemap/index.astro` (οδηγοί/στάδια αυτόματα) |
| SEO: sitemap.xml, robots, RSS, meta/structured data, Search Console | `astro.config.mjs` (`@astrojs/sitemap` → `/sitemap-index.xml`) · `public/robots.txt` · RSS οδηγών `src/lib/rss.ts` (`/rss.xml`, `/en/rss.xml`) · canonical/hreflang/Open Graph/Twitter/JSON-LD στο `src/layouts/Base.astro` (props `type`, `published`, `crumbs`) · εικόνα κοινοποίησης `public/og-default.png` · `googleSiteVerification`, `bingSiteVerification`, `sameAs` στο `src/config/site.ts` |
| Χορηγοί / affiliate | `src/data/partners.json` (`placement`: `sidebar` ή `home`) |
| Κείμενα μενού/κουμπιών | `src/i18n/index.ts` (`UI`) |
| Μενού (sidebar) | `src/components/Sidebar.astro` |
| Header με λογότυπο / footer | `src/components/Header.astro`, `Footer.astro` |
| Στυλ | `src/styles/site.css` (νέο), `src/styles/legacy.css` (παλιά κοινά στυλ), `src/styles/calculator.css` |
| Αρχική σελίδα (Όραμα, DIY, YouTube, χορηγός) | `src/pages/[...lang]/index.astro` |
| Σελίδες κατηγοριών του μενού: Οδηγοί / Εργαλεία / Ενέργεια στην Ελλάδα / Το έργο μου (εξαρτήματα + στάδια) | `src/pages/[...lang]/guides/index.astro`, `tools/index.astro`, `greece/index.astro`, `project/index.astro` |
| Ρυθμίσεις συστήματος (κουτί JK BMS PB2A16S20P: τιμή, εξήγηση, πηγή Off-Grid Garage / Akkudoktor wiki) · κουτί Victron (Cerbo GX, MultiPlus-II, MPPT) με κόκκινη σημείωση | δεδομένα `src/data/settings-jkbms.json`, `src/data/settings-victron.json` · σελίδα `src/pages/[...lang]/settings/index.astro` |
| Αποτέλεσμα σχεδιασμού που προ-συμπληρώνει MPPT και καλώδια | `localStorage apollo_design_out` (γράφεται στο `design.astro`) |
| Live οθόνη του συστήματος (16:9, VRM + καιρός· αριστερά γραφικό ήλιος/δίκτυο/σπίτι/μπαταρία με κάρτες πληροφοριών που εμφανίζονται μία-μία: `renderFlow`/`renderCards`/`IC_IDS`· στοιχεία EM540 από την υπηρεσία `grid` του VRM) | `public/apollo_live.html` (`?lang=en` για αγγλικά), API: `api/vrm.js` |
| Σελίδα «Το σύστημά μου live» (dashboard στο κύριο μέρος, ανοίγει μεγάλο με κλικ) | `src/pages/[...lang]/live/index.astro` |
| Shelly στη live οθόνη (κυλιόμενη καρτέλα on/off + W) | λίστα συσκευών και Device ID: `public/data/shelly-live.json` · API: `api/shelly.js` (Shelly Cloud v2) |
| Μικρογραφίες live στην αρχική | `screens` στο `src/pages/[...lang]/index.astro` |
| YouTube live στην αρχική (κανάλι) | `youtubeChannelId` στο `src/config/site.ts` |
| Υπολογιστής σκιάσεων | `src/legacy/calculator.html`, `src/legacy/calculator.js`, `public/pv_model.js` |
| Υπολογιστής PVGIS (Οδηγοί) | `src/pages/[...lang]/guides/pvgis.astro`, API: `api/pvgis.js` (χωρίς κλειδί, cache 7 ημέρες) |
| Εργαλεία Οδηγών: σχεδιασμός συστήματος, MPPT, σύγκριση πάνελ, μπαταρία, καλώδια, απόσβεση | `src/pages/[...lang]/guides/{design,mppt,panels,battery,cables,payback}.astro` · κοινοί υπολογισμοί (μοντέλα MPPT/MultiPlus, πίνακες καλωδίων): `public/js/pv-tools.js` · κοινό στυλ: `src/styles/tools.css` |
| Κέλυφος εργαλείων σε μορφή dashboard (στενή μπάρα εργαλείων, στήλη «Κοινές τιμές», σκούρο Victron) | `src/components/ToolShell.astro` (`active`, `uses` = ποιες κοινές τιμές, slot `inputs` = πεδία του εργαλείου) · κοινές τιμές σε localStorage: `public/js/pv-shared.js` (`PVS.get/set/on/panel`) · πόλεις: `src/data/cities.json` · στυλ: τέλος του `src/styles/tools.css` |
| Πάνελ για σύγκριση/MPPT/σχεδιασμό (στοιχεία datasheet, `bifacial`: συντελεστής πίσω όψης % ή `null`) | `src/data/panels.json` |
| Αποποίηση ευθύνης στο τέλος των εργαλείων | `src/components/ToolDisclaimer.astro` (`materials` = και η γραμμή «προτεινόμενα υλικά») |
| Σύνδεσμοι Victron (datasheet / σελίδα) και MultiPlus-II (ισχύς, ιδιοκατανάλωση, ασφάλεια/καλώδιο μπαταρίας και AC κατά το εγχειρίδιο) | `LINKS`, `INV`, `AC_MM` στο `public/js/pv-tools.js` |
| Banner χορηγού στο κάτω μέρος των εργαλείων | `src/components/PartnerBanner.astro` (χορηγοί με `placement: home`) |
| Γραμμή affiliate στο footer | `src/components/Footer.astro` |
| Αναδυόμενο παράθυρο για τις live οθόνες (κλικ σε σύνδεσμο με `data-live`· οι αυτόνομες σελίδες μένουν για live stream) | `src/components/LiveModal.astro` |
| Οδηγοί των εργαλείων (σχεδιασμός, MPPT, πάνελ, μπαταρία, καλώδια, απόσβεση) | `src/content/guides/{el,en}/{system-design,choosing-mppt,choosing-panels,battery-sizing,cable-sizing,solar-payback}.md` · σύνδεσμος στο κάτω μέρος της στήλης τιμών: `GUIDE` στο `ToolShell.astro` |
| Ενέργεια Ελλάδας live (αυτόνομη σελίδα 16:9) | `public/greece_energy.html`, API: `api/greece.js` · μεγάλα Φ/Β και αιολικά πάρκα (ισχύς, θέση, κάτοχος): `RES` · θερμικές/υδροηλεκτρικές μονάδες: `PLANTS` · νησιωτικές διασυνδέσεις και GSI (`st`: op/fut, `dc` = HVDC): `CAB` · σημάδια περιοχών με πολλά μικρά έργα (μόνο στον γενικό χάρτη): `SMALL`/`smallPick()` · στάση «Κορεσμός του δικτύου» (`sat:1` στο `REG`, ζώνες στο `drawMap`) · περιοχές του ζουμ: `REG` · ποια φαίνονται χωρίς να μπλέκονται: `resVis()` · βέλη ροής στα σύνορα με αιχμή (`arrowhd`) · μπάρα κατάστασης `#grs` |
| Το ρεύμα της Ελλάδας σε αριθμούς (16:9: διάγραμμα ροών παραγωγή/εισαγωγές → κατανάλωση/εξαγωγές/άντληση, KPI, φθηνότερες ώρες, «σήμερα από 00:00», μίγμα τώρα, συχνότητα με βελόνα, 3 ρολόγια, ήχος Web Audio + κυματομορφή, `?sound=1` για αυτόματο ήχο· στη σελίδα «Ενέργεια στην Ελλάδα») | `public/greece_numbers.html` (`sankey()`, `cheapest()`, `startAudio()`/`audio()`, θέσεις αιολικών για τον άνεμο: `WINDS`) · API: `api/greece.js` (+ `pump`), `api/frequency.js` (Energy-Charts, cache 60΄΄), Open-Meteo · αγγλικά: `public/i18n/greece_numbers.en.js` |
| Μπάρα κατάστασης στις οθόνες ενέργειας (φανάρι ΑΠΕ/τιμής, συχνότητα 30΄, προειδοποιήσεις ΕΜΥ) | `public/js/gr-status.js` (`GRS.mount(id,{compact})`, `GRS.update(D)`, `GRS.on('freq'|'warn', fn)`) · API: `api/frequency.js`, `api/warnings.js` (MeteoAlarm Ελλάδα, cache 10΄) |
| Η Ελλάδα στην Ευρώπη (16:9: χάρτης-πλακίδια 15 χωρών με εναλλασσόμενη μετρική τιμή/ΑΠΕ/CO₂/ήλιος, κατάταξη τιμών, ΑΠΕ 24 ωρών, καμπύλες τιμής, μίγμα τώρα· στη σελίδα «Ενέργεια στην Ευρώπη») | `public/europe_energy.html` (χώρες/θέσεις: `ZONES`, μετρικές: `METRICS`) · API: `api/europe.js` (ENTSO-E A44 + A75 ανά χώρα, cache 15΄· ζώνες EIC: `ZONES`) · αγγλικά: `public/i18n/europe_energy.en.js` |
| Τι κερδίζει το σύστημά μου (16:9: € που δεν πληρώθηκαν, CO₂, αυτονομία, ντόνατ ήλιος/μπαταρία/δίκτυο, 30 ημέρες, ανά μήνα, κόστος ανά συσκευή Shelly, μπαταρία, πρόβλεψη/πραγματικότητα· στη σελίδα «Το σύστημά μου live») | `public/apollo_savings.html` · ρυθμίσεις (τιμή kWh, CO₂, μπαταρία, πάνελ): `public/data/savings.json` · API: `api/vrm.js?type=savings`, `api/shelly.js`, `api/greece.js` (CO₂), Open-Meteo · αγγλικά: `public/i18n/apollo_savings.en.js` |
| Ενέργεια στην Ευρώπη (16:9: χάρτης 28 χωρών με εναλλασσόμενες μετρικές ΑΠΕ/τιμή/ζήτηση/άνεμος/ήλιος/CO₂/πυρηνικά/αέριο/εμπόριο, ζουμ σε κάθε χώρα της περιήγησης, KPI με «από την προηγούμενη ώρα», λωρίδα Σήμερα/Αύριο/Εγκατεστημένα, «Τι παράγει τώρα η Ευρώπη», καρτέλες: αναλυτικά χώρα, αξιοποίηση μονάδων, αέριο, CO₂, beeswarm, συχνότητα 12 ωρών, πράσινο ρεύμα, εμπόριο, τιμές αύριο· `?topic=gas` ξεκινά από μία καρτέλα) | `public/europe_grid.html` (χώρες `CN`, μετρικές `METRICS`, καρτέλες `TOPICS`/`render()`, περιήγηση `tour()`) · API: `api/europe-grid.js` (ENTSO-E A44/A75/A65/A68 για 28 χώρες, ανανέωση σε δόσεις των 8 χωρών (`PER_CALL`, κομμάτια στο κλειδί `europe-grid-parts`, όσο λείπουν χώρες κάθε 1΄, μετά κάθε 15΄)· εγκατεστημένα με `?part=cap` σε δόσεις· διαγνωστικά `?diag=1`· ζώνες `ZONES`) · έλεγχος από έξω: GitHub Actions → «API check», `api/frequency.js?h=12` · χάρτης `public/data/europe-map.json` (φτιάχνεται με `scripts/build-europe-map.mjs`, Natural Earth/world-atlas) · αγγλικά: `public/i18n/europe_grid.en.js` |
| Κατηγορία «Ενέργεια στην Ευρώπη» (μενού, μετά την «Ενέργεια στην Ελλάδα»: europe_grid + europe_energy) | `src/pages/[...lang]/europe/index.astro` · κλειδί μενού `europeCat` |
| Σύγκριση προγραμμάτων ενέργειας (μενού, μετά τον «Ήλιο της Ελλάδας»· ρεύμα ανά μήνα για 200–600 kWh, αέριο ανά ΕΤΟΣ για 3.000–15.000 kWh) | τιμές `src/data/tariffs.json` (πεδία: `_doc`· έλεγχος `node scripts/check-tariffs.mjs`) · υπολογισμός/πίνακας `src/lib/tariffs.ts` · σελίδα `src/pages/[...lang]/providers/index.astro` · ομάδα «Ενεργειακό προφίλ» (νυχτερινό, αυτοκίνητο, μικρό/μεγάλο σπίτι, φοιτητές, Φ/Β, ρεύμα + αέριο, αέριο κουζίνας): `src/lib/profiles.ts` (`PROFILES`, `pick()`), νυχτερινές τιμές `night` στο `tariffs.json` · ρυθμιζόμενες χρεώσεις και φόροι: `regulated` στο `tariffs.json`, `billRows()` (όλα εκτός από ΕΡΤ, δημοτικά τέλη, ΤΑΠ) · αέριο: προφίλ θέρμανσης Νοέ–Μάρ με μέσες θερμοκρασίες 19 πόλεων (`src/data/heating-climate.json`, `gasProfile()`), TTF 12 μηνών (`wholesale.ttfHistory`)· όλα σταθερά αρχεία και υπολογισμός στον browser, χωρίς API · πορτοκαλί: `src/components/OrangePanel.astro`, `src/lib/dynamic.ts`, ωριαίες τιμές ενός έτους `/api/greece?prices=365` (ανανέωση κάθε 12 ώρες, κλειδί `greece-prices-year`) και `?prices=30` για σήμερα/αύριο, ζητούνται μόνο όταν ανοίξει το «Πορτοκαλί» → `lib/greece-prices.js` (όχι νέο αρχείο στο `api/`: το δωρεάν πλάνο της Vercel έχει όριο 12 λειτουργιών· ENTSO-E, εφεδρικά Energy-Charts) (τα χρώματα μπλε/πράσινο/κίτρινο/πορτοκαλί είναι οι επίσημες κατηγορίες τιμολογίων, μόνο ως ενδείξεις) · μηνιαία ενημέρωση κάθε 2 του μήνα · **μόνο πάροχοι:** κάθε εγγραφή θέλει `ok: true` (τιμή ή τύπος από τη σελίδα/έγγραφα του παρόχου), όχι ιστοσελίδες σύγκρισης |
| Αρχείο μετρητή (CSV) στη «Σύγκριση προγραμμάτων ενέργειας»: ένα για ρεύμα, ένα για αέριο, ισχύει σε όλες τις κατηγορίες μέχρι την «Κατάργηση αρχείου»· αναγωγή (< 45 ημέρες → μήνας, 45–350 → έτος, ≥ 350 → 12 πραγματικοί μήνες) και αλλαγή μηνών από τον χρήστη | ανάγνωση, αναγωγή, αποθήκευση (localStorage `apollo_usage_v1`, δεν ανεβαίνει πουθενά) `src/lib/usage.ts` · κάρτα `src/components/UsageFile.astro` · κόστος ανά μήνα: `View.use` και `monthly()` στο `src/lib/tariffs.ts`, κάρτα «Λογαριασμός ανά μήνα» `byMonth()` στη σελίδα (αέριο πάντα, ρεύμα με αρχείο), πορτοκαλί: `usePrice()` στο `src/lib/dynamic.ts` |
| Γραμμή χρόνου στις καρτέλες που εναλλάσσονται (greece_energy, greece_sun, apollo_savings, europe_energy, apollo_live) | `public/js/rot-bar.js` (`RTB(id, ms)` στο τέλος κάθε σελίδας· ο χρόνος πρέπει να ταιριάζει με το `setInterval` της σελίδας) |
| «Ενέργεια της Ελλάδας»: γραμμές «Από την προηγούμενη ώρα» και «Αύριο» (μέση τιμή, φθηνότερη/ακριβότερη ώρα) κάτω από το μίγμα (`?v=1` τις κρύβει) | `v2()` στο `public/greece_energy.html` |
| Ο ήλιος της Ελλάδας σήμερα (16:9, kWh/m² ημέρας σε 30 πόλεις: μέχρι τώρα + πρόβλεψη) | `public/greece_sun.html` (Open-Meteo απευθείας από τον browser· σκόνη: Open-Meteo Air Quality `loadDust()`, καρτέλα «Σκόνη και απόδοση πάνελ» με το Apollo σήμερα από το VRM: `dustPanel()`/`loadApollo()`), χάρτης: `public/js/greece-map.js` · περιήγηση κάμερας ανά πόλη: `TOUR`, `camera()` |
| 24/7 YouTube live (Raspberry Pi / VPS με Docker: εναλλαγή των 5 dashboards ενέργειας (Ελλάδα, αριθμοί, ήλιος, Ευρώπη ×2· όχι live/κέρδη), αυτόματη μέτρηση ανάλυσης/fps, hardware encoder στο Pi 4) | σελίδα εναλλαγής `public/stream.html` (`?p=`, `&min=`) · `streaming/stream.sh` (`PROFILE`, `MODE=bench`, `ENCODER`), `streaming/Dockerfile`, οδηγίες `streaming/README.md` · **agent του pi-server** (κάθε λεπτό από το GitHub): ρυθμίσεις `streaming/pi.env`, εντολή μίας φοράς `streaming/pi-cmd` (αριθμός + restart/recreate/rebuild/reboot), κατάσταση `/api/pi-status` (`api/pi-status.js`, διάβασμα με GitHub Actions → API check), εγκατάσταση `streaming/install-agent.sh` |
| Λογότυπα / favicon | `public/logo-dark.svg` (σκούρο φόντο), `public/logo-light.svg` (ανοιχτό), `public/logo-mark.svg`, `public/favicon.svg` |
| Αρχική στα αγγλικά για επισκέπτες εκτός Ελλάδας (χώρα από το Vercel, cookie `apollo_lang` από το κουμπί γλώσσας, όχι για bots) | `middleware.js` (Vercel Routing Middleware) |
| Redirects παλιών URL (`zeus_switch.html` κ.λπ.) | `vercel.json` |

## Στάδιο (`src/content/stages/*.json`)
`order`, `slug`, `title`, `navLabel`, `subtitle`, `scope`, `icon` (SVG), `items[]` (`el`, `en`, προαιρετικά `video`),
προαιρετικά `materials`, `note`, `images[]` (Cloudinary), `products[]` (ids αρχείων από `products/`, π.χ. `victron-cerbo-gx-core`).

## Προϊόν (`src/content/products/*.json`)
`order`, `name`, `category` (από `categories.ts`), `status` (`installed` | `planned`), `images[]`, `description`,
`datasheet` (`{url, kind: datasheet|manual}` ή `null`), `video`, `stores[]` (`{name, url}` – affiliate links),
`shop` (`enabled`, `price`, `currency`, `sku`, `buyUrl` – π.χ. Stripe Payment Link, `stock`).
Το προϊόν εμφανίζεται στο κατάστημα μόνο αν `SITE.shopEnabled` **και** `shop.enabled` **και** υπάρχει `price`.

## Εντολές
```
npm install
npm run dev      # http://localhost:4321
npm run build    # παράγει dist/
```

## Μεταβλητές περιβάλλοντος (Vercel)
`VRM_TOKEN`, `VRM_INSTALLATION_ID` (api/vrm.js), `SHELLY_AUTH_KEY`, `SHELLY_SERVER` (π.χ. `shelly-123-eu.shelly.cloud`), προαιρετικά `SHELLY_IDS` (api/shelly.js), `ENTSOE_TOKEN` ή `ENTSIO_API_TOKEN` (api/greece.js, api/europe.js, api/europe-grid.js). `RESEND_API_KEY` (api/contact.js, φόρμα επικοινωνίας). Χωρίς κλειδί: api/frequency.js (Energy-Charts), api/warnings.js (MeteoAlarm).
Κοινή μνήμη για το ENTSO-E (όριο 400 αιτήματα/λεπτό ανά κλειδί): `KV_REST_API_URL` + `KV_REST_API_TOKEN` (Upstash for Redis από το Storage της Vercel· ή `UPSTASH_REDIS_REST_URL`/`_TOKEN`). Τη χρησιμοποιούν τα api/greece.js, api/europe.js, api/europe-grid.js μέσω `lib/shared-cache.js` (`shared(key, ttl, build)`: μόνο ένα αντίγραφο ανανεώνει τη φορά). Χωρίς αυτές, κάθε αντίγραφο έχει δική του μνήμη όπως πριν. Φύλακας χώρου (δωρεάν 250 MB): γράφονται μόνο τα κλειδιά του `ALLOWED`, καμία τιμή > 1 MB (`MAX_VALUE`), όλα με λήξη· ιστορικό μόνο με `history(name, item)` (έως 400 εγγραφές / 20 MB, λήξη 400 ημέρες). Χρήση: `/api/cache-health` · εβδομαδιαίος έλεγχος (Κυρ. 09:23 UTC, issue στο GitHub αν > 50 % ή άγνωστα κλειδιά): `.github/workflows/cache-health.yml`. Eviction στο Upstash: δεν ενεργοποιείται από τη Vercel· δεν χρειάζεται, αφού όλα τα κλειδιά έχουν λήξη και ο φύλακας κρατά το μέγεθος.
