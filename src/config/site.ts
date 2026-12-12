// ─────────────────────────────────────────────────────────────
//  Βασικές ρυθμίσεις του site. Αλλάζεις εδώ, ισχύει παντού.
// ─────────────────────────────────────────────────────────────
export const SITE = {
  name: 'apolloproject.tech',
  url: 'https://apolloproject.tech',
  author: 'Mike Voudigaris',

  /** Κατάστημα: όταν γίνει true εμφανίζονται το μενού «Κατάστημα», οι σελίδες /shop
   *  και οι τιμές/κουμπιά αγοράς στα προϊόντα που έχουν shop.enabled = true. */
  shopEnabled: false,

  /** YouTube: το κανάλι που μεταδίδει live (εμφανίζεται στην αρχική κάτω από τις μικρογραφίες). */
  youtubeChannelId: 'UC3AhPJ7dzODR_lFB4-QSk0w',

  /** Cloudinary: όλες οι εικόνες περνάνε από εδώ (src/lib/cloudinary.ts). */
  cloudinary: { cloudName: 'dt0szquq' },

  /** Victron χρώματα (ίδια με το παλιό site). Χρησιμοποιούνται στο src/styles/site.css. */
  colors: { victronBlue: '#235a99', victronOrange: '#ff7420', sidebar: '#3b8ebb' },
} as const;
