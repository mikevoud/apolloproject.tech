// Κοινή μνήμη (Upstash Redis μέσω REST) για όλα τα αντίγραφα των λειτουργιών της Vercel.
// Σκοπός: μόνο ΕΝΑ αντίγραφο τη φορά ζητά δεδομένα από το ENTSO-E (όριο 400 αιτήματα/λεπτό ανά κλειδί).
//
// Env vars (μπαίνουν μόνα τους όταν συνδέσεις το Upstash for Redis από την καρτέλα Storage της Vercel):
//   KV_REST_API_URL + KV_REST_API_TOKEN   ή   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
// Χωρίς αυτά, η shared() απλώς τρέχει την build() όπως πριν (μνήμη μόνο μέσα στο κάθε αντίγραφο).
//
// shared(key, ttlS, build):
//   1. αν υπάρχει αποθηκευμένο αποτέλεσμα νεότερο από ttlS → το επιστρέφει
//   2. αλλιώς παίρνει «κλειδαριά» (SET NX, 3 λεπτά): μόνο ένα αντίγραφο τρέχει την build() και γράφει το αποτέλεσμα
//   3. τα υπόλοιπα επιστρέφουν το παλιό αποτέλεσμα (ή περιμένουν έως 90΄΄ αν δεν υπάρχει κανένα)
//   Τα αποτελέσματα κρατιούνται 2 ημέρες, ώστε να υπάρχει πάντα κάτι να δείξουμε αν το ENTSO-E πέσει.

const URL_ = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOK = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
export const sharedEnabled = () => !!(URL_() && TOK());

async function redis(...cmd) {
  const r = await fetch(URL_(), {
    method: 'POST', headers: { Authorization: 'Bearer ' + TOK(), 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd), signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error('redis ' + r.status);
  return (await r.json()).result;
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const read = async key => { const v = await redis('GET', 'apollo:' + key); return v ? JSON.parse(v) : null; };

export async function shared(key, ttlS, build) {
  if (!sharedEnabled()) return build();
  let cur = null;
  try { cur = await read(key); } catch (e) { console.error('shared-cache read', e.message); return build(); }
  if (cur && Date.now() - cur.at < ttlS * 1000) return cur.d;
  let got = false;
  try { got = (await redis('SET', 'apollo:lock:' + key, String(Date.now()), 'NX', 'EX', '180')) === 'OK'; } catch (e) { return build(); }
  if (got) {
    try {
      const d = await build();
      await redis('SET', 'apollo:' + key, JSON.stringify({ at: Date.now(), d }), 'EX', '172800').catch(e => console.error('shared-cache write', e.message));
      return d;
    } catch (e) {
      if (cur) return cur.d; // το ENTSO-E δεν απάντησε: το τελευταίο καλό
      throw e;
    } finally { await redis('DEL', 'apollo:lock:' + key).catch(() => {}); } // await: η Vercel «παγώνει» τη λειτουργία μετά την απάντηση
  }
  if (cur) return cur.d; // άλλο αντίγραφο ανανεώνει αυτή τη στιγμή
  for (let i = 0; i < 30; i++) { await sleep(3000); const v = await read(key).catch(() => null); if (v) return v.d; }
  throw new Error('shared-cache: timeout waiting for ' + key);
}
