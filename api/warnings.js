// Vercel Serverless Function  →  /api/warnings   (js/gr-status.js)
//
// Ενεργές προειδοποιήσεις καιρού για την Ελλάδα από το MeteoAlarm (EUMETNET, με τα στοιχεία της ΕΜΥ),
// ροή Atom/CAP, χωρίς κλειδί. Cache 10 λεπτά.
// Επιστρέφει: { count, level (0-3: πράσινο, κίτρινο, πορτοκαλί, κόκκινο), items: [{event, level, area, onset, expires}] }

const FEED = 'https://feeds.meteoalarm.org/feeds/meteoalarm-legacy-atom-greece';
const CACHE_S = 600;

const tag = (s, t) => { const m = s.match(new RegExp('<' + t + '[^>]*>([\\s\\S]*?)</' + t + '>')); return m ? m[1].replace(/<!\[CDATA\[|\]\]>/g, '').trim() : ''; };
const SEV = { Minor: 1, Moderate: 1, Severe: 2, Extreme: 3 };

function level(entry) {
  // awareness_level: "2; yellow; Moderate" (όταν υπάρχει), αλλιώς από το severity
  const al = tag(entry, 'cap:awareness_level') || tag(entry, 'awareness_level');
  const m = al.match(/^\s*(\d)/);
  if (m) return Math.max(0, Math.min(3, +m[1] - 1));
  return SEV[tag(entry, 'cap:severity')] || 0;
}

async function build() {
  const r = await fetch(FEED, { headers: { accept: '*/*', 'user-agent': 'apolloproject.tech (+https://www.apolloproject.tech)' }, signal: AbortSignal.timeout(20e3) });
  if (!r.ok) throw new Error('meteoalarm ' + r.status);
  const xml = await r.text(), now = Date.now();
  const items = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(m => {
    const e = m[1];
    return {
      event: tag(e, 'cap:event') || tag(e, 'title'),
      level: level(e),
      area: tag(e, 'cap:areaDesc'),
      onset: Date.parse(tag(e, 'cap:onset') || tag(e, 'cap:effective')) || null,
      expires: Date.parse(tag(e, 'cap:expires')) || null,
      status: tag(e, 'cap:message_type') || tag(e, 'cap:msgType'),
    };
  }).filter(x => x.level >= 1 && (!x.expires || x.expires > now) && !/cancel/i.test(x.status));
  items.sort((a, b) => b.level - a.level || (a.onset || 0) - (b.onset || 0));
  return { updated: now, count: items.length, level: items.reduce((a, x) => Math.max(a, x.level), 0), items: items.slice(0, 20), source: 'MeteoAlarm (EUMETNET) · ΕΜΥ' };
}

let memo = null, inflight = null;
export default async function handler(req, res) {
  try {
    if (!memo || Date.now() - memo.at > CACHE_S * 1000) {
      inflight ||= build().then(d => (memo = { at: Date.now(), d })).finally(() => (inflight = null));
      await inflight;
    }
    res.setHeader('Cache-Control', `public, s-maxage=${CACHE_S}, stale-while-revalidate=1800`);
    res.status(200).json(memo.d);
  } catch (e) {
    console.error(e);
    if (memo) { res.setHeader('Cache-Control', 'public, s-maxage=60'); return res.status(200).json(memo.d); }
    res.status(502).json({ error: String(e.message || e) });
  }
}
