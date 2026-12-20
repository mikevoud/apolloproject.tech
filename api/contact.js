// Vercel Serverless Function  →  POST /api/contact   (φόρμα επικοινωνίας, σελίδα /contact/)
//
// Env vars: RESEND_API_KEY (δωρεάν λογαριασμός στο resend.com με το email παραλήπτη)· προαιρετικά CONTACT_TO
// (προεπιλογή voudigaris@gmail.com) και CONTACT_FROM (προεπιλογή «apolloproject.tech <onboarding@resend.dev>»,
// που χωρίς επιβεβαιωμένο domain στέλνει μόνο στο email του λογαριασμού Resend).
// Spam: κρυφό πεδίο «website», τουλάχιστον 3΄΄ συμπλήρωσης, έως 5 μηνύματα/ώρα ανά IP (κοινή μνήμη), όρια μήκους.
import { rateLimit } from '../lib/shared-cache.js';

const TO = () => process.env.CONTACT_TO || 'voudigaris@gmail.com';
const FROM = () => process.env.CONTACT_FROM || 'apolloproject.tech <onboarding@resend.dev>';
const clean = (v, n) => String(v || '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').trim().slice(0, n);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'method' });
  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
  // κρυφό πεδίο ή υπερβολικά γρήγορη συμπλήρωση: «επιτυχία» χωρίς αποστολή (για να μη μαθαίνουν τα bots)
  if (b.website || +b.ms < 3000) return res.status(200).json({ ok: true });
  const name = clean(b.name, 100), email = clean(b.email, 200), subject = clean(b.subject, 150), message = clean(b.message, 5000);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || message.length < 10 || !b.ok) return res.status(400).json({ error: 'invalid' });
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (!(await rateLimit('contact', ip, 5, 3600).catch(() => true))) return res.status(429).json({ error: 'rate' });
  if (!process.env.RESEND_API_KEY) { console.error('contact: RESEND_API_KEY is not set'); return res.status(503).json({ error: 'not configured' }); }
  const text = `Από: ${name} <${email}>\nΓλώσσα: ${b.lang === 'en' ? 'English' : 'Ελληνικά'}\nΘέμα: ${subject || '–'}\n\n${message}\n\n— Φόρμα επικοινωνίας apolloproject.tech`;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: FROM(), to: [TO()], reply_to: email, subject: `apolloproject.tech: ${subject || 'μήνυμα από ' + name}`, text }),
      signal: AbortSignal.timeout(15e3),
    });
    if (!r.ok) throw new Error('resend ' + r.status + ' ' + (await r.text()).slice(0, 200));
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error('contact', e.message);
    return res.status(502).json({ error: 'send failed' });
  }
}
