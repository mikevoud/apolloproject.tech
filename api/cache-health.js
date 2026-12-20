// Vercel Serverless Function  →  /api/cache-health
// Πόσο χώρο πιάνει η κοινή μνήμη (Upstash Redis): κλειδιά, MB, % του ορίου (CACHE_LIMIT_MB, προεπιλογή 250), τα μεγαλύτερα κλειδιά
// και κλειδιά που δεν είναι στη λίστα ALLOWED. Δεν δείχνει περιεχόμενο ούτε κλειδιά πρόσβασης.
// Το διαβάζει κάθε Κυριακή το .github/workflows/cache-health.yml και ανοίγει issue στο GitHub αν περάσει το 50 %.
import { health } from '../lib/shared-cache.js';

export default async function handler(req, res) {
  try {
    const h = await health();
    res.setHeader('Cache-Control', 'public, s-maxage=300');
    res.status(200).json({ updated: Date.now(), ...h });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: String(e.message || e) });
  }
}
