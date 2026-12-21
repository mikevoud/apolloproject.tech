// Vercel Serverless Function  →  /api/pi-status
// POST: ο agent του pi-server (streaming/agent.sh) στέλνει κάθε λεπτό την κατάσταση του stream (χωρίς το stream key).
// GET:  η τελευταία κατάσταση (για έλεγχο από έξω, π.χ. GitHub Actions → «API check» με path /api/pi-status).
import { getJSON, setJSON, rateLimit } from '../lib/shared-cache.js';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'POST') {
      const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
      if (!(await rateLimit('pi', ip, 10, 60).catch(() => true))) return res.status(429).json({ error: 'rate' });
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      const s = JSON.stringify(b);
      if (s.length > 60000 || typeof b.host !== 'string') return res.status(400).json({ error: 'invalid' });
      await setJSON('pi-status', { ...b, received: Date.now() }, 7 * 86400);
      return res.status(200).json({ ok: true });
    }
    const d = await getJSON('pi-status');
    return res.status(200).json(d ? { ...d, ageMin: Math.round((Date.now() - d.received) / 6e4) } : { error: 'no status yet' });
  } catch (e) {
    return res.status(500).json({ error: String(e.message || e) });
  }
}
