# apolloproject.tech – οδηγίες για αλλαγές

Δίγλωσσο (EL/EN) site για το αυτόνομο φωτοβολταϊκό του Mike Voudigaris. Χτίζεται με **Astro** (στατικές σελίδες) και ανεβαίνει στη **Vercel**.
Όλο το περιεχόμενο βρίσκεται σε αρχεία δεδομένων· τις περισσότερες αλλαγές τις κάνεις χωρίς να αγγίξεις κώδικα.

## Κανόνες
- **Χρώματα:** μόνο Victron μπλε `#235a99` (σκούρο `#16375e`) και πορτοκαλί `#ff7420`, sidebar `#3b8ebb`. Ορίζονται στο `src/styles/site.css` (`:root`).
- **ΧΩΡΙΣ λογική προόδου:** καμία μπάρα/ποσοστό/checkbox ολοκλήρωσης. Τα στάδια δείχνουν απλώς τα βήματα.
- **Γλώσσες:** Ελληνικά στο `/`, Αγγλικά στο `/en/`. Κάθε κείμενο είναι `{ "el": "...", "en": "..." }`.
- **Εικόνες:** στο Cloudinary (cloud `dt0szquq`). Στα δεδομένα βάζεις το πλήρες URL ή το public id· το `cld()` (`src/lib/cloudinary.ts`) προσθέτει `f_auto,q_auto` και μέγεθος.
- **Κατάστημα:** κρυφό. Ανάβει με `shopEnabled: true` στο `src/config/site.ts`.
- Πριν από commit: `npm run build` πρέπει να περνάει.

## Πού είναι τι
| Θέλω να αλλάξω… | Αρχείο |
|---|---|
| Ένα στάδιο του έργου (τίτλος, βήματα, σημειώσεις, φωτογραφίες, βίντεο) | `src/content/stages/<slug>.json` |
| Ένα εξάρτημα / προϊόν (περιγραφή, φωτογραφίες, datasheet, καταστήματα, τιμή) | `src/content/products/<slug>.json` |
| Νέος οδηγός | αντίγραψε το `src/content/guides/_template.md` σε `guides/el/<όνομα>.md` (+ `guides/en/<όνομα>.md`) |
| Κατηγορίες προϊόντων / φίλτρα | `src/data/categories.ts` |
| Διαγράμματα αρχικής | `src/data/diagrams.json` |
| Χορηγοί / affiliate | `src/data/partners.json` (`placement`: `sidebar` ή `home`) |
| Κείμενα μενού/κουμπιών | `src/i18n/index.ts` (`UI`) |
| Μενού (sidebar) | `src/components/Sidebar.astro` |
| Header με λογότυπο / footer | `src/components/Header.astro`, `Footer.astro` |
| Στυλ | `src/styles/site.css` (νέο), `src/styles/legacy.css` (dashboard Victron), `src/styles/calculator.css` |
| Αρχική σελίδα | `src/pages/[...lang]/index.astro` |
| Live τηλεμετρία Victron (HTML + JS) | `src/legacy/home/dashboard.html`, `src/legacy/home.js`, API: `api/vrm.js` |
| Υπολογιστής σκιάσεων | `src/legacy/calculator.html`, `src/legacy/calculator.js`, `public/pv_model.js` |
| Ενέργεια Ελλάδας live (αυτόνομη σελίδα 16:9) | `public/greece_energy.html`, API: `api/greece.js` |
| Λογότυπα / favicon | `public/logo-dark.svg` (σκούρο φόντο), `public/logo-light.svg` (ανοιχτό), `public/logo-mark.svg`, `public/favicon.svg` |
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
`VRM_TOKEN`, `VRM_INSTALLATION_ID` (api/vrm.js), `ENTSOE_TOKEN` ή `ENTSIO_API_TOKEN` (api/greece.js).
