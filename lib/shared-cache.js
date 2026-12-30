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

/* ---------- φύλακας χώρου (δωρεάν πλάνο: 250 MB) ----------
   1. Γράφονται ΜΟΝΟ τα κλειδιά της λίστας ALLOWED (+ ιστορικό «hist:<όνομα>» μέσω history()).
   2. Καμία τιμή πάνω από MAX_VALUE: αν ξεφύγει, δεν γράφεται (το site δουλεύει σαν να μην υπάρχει βάση).
   3. Όλα έχουν λήξη (cache 2 ημέρες, κλειδαριές 3 λεπτά, ιστορικό HIST_TTL_S).
   Νέο κλειδί cache = νέα γραμμή στο ALLOWED. */
export const ALLOWED = ['greece', 'europe', 'europe-grid', 'europe-cap', 'europe-grid-parts', 'europe-cap-parts', 'europe-grid-diag', 'pi-status', 'greece-prices', 'greece-prices-year', 'greece-sun-year'];
export const MAX_VALUE = 1_000_000;          // bytes ανά τιμή
export const LIMIT_MB = +(process.env.CACHE_LIMIT_MB || 250);
const HIST_MAX_ITEMS = 400, HIST_MAX_BYTES = 20_000_000, HIST_TTL_S = 400 * 86400;
const allowed = key => ALLOWED.includes(key);
const read = async key => { const v = await redis('GET', 'apollo:' + key); return v ? JSON.parse(v) : null; };

export async function shared(key, ttlS, build) {
  if (!sharedEnabled() || !allowed(key)) { if (sharedEnabled()) console.error('shared-cache: key not allowed', key); return build(); }
  let cur = null;
  try { cur = await read(key); } catch (e) { console.error('shared-cache read', e.message); return build(); }
  if (cur && Date.now() - cur.at < (cur.ttl || ttlS) * 1000) return cur.d; // η build() μπορεί να ορίσει δικό της χρόνο με d.ttlS
  let got = false;
  try { got = (await redis('SET', 'apollo:lock:' + key, String(Date.now()), 'NX', 'EX', '180')) === 'OK'; } catch (e) { return build(); }
  if (got) {
    try {
      const d = await build();
      const val = JSON.stringify({ at: Date.now(), d, ttl: d && d.ttlS });
      if (val.length > MAX_VALUE) console.error('shared-cache: value too big, not stored', key, val.length);
      else await redis('SET', 'apollo:' + key, val, 'EX', '172800').catch(e => console.error('shared-cache write', e.message));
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

/* ---------- ιστορικό με σταθερό μέγεθος (για μελλοντικά ρεκόρ κ.λπ.) ----------
   history('records', {t, ...}) → κρατά τις τελευταίες HIST_MAX_ITEMS εγγραφές (οι παλαιότερες σβήνουν),
   το πολύ HIST_MAX_BYTES συνολικά, και όλη η λίστα λήγει αν δεν γραφτεί τίποτα για 400 ημέρες. */
export async function history(name, item, maxItems = HIST_MAX_ITEMS) {
  if (!sharedEnabled()) return false;
  const v = JSON.stringify(item), n = Math.min(maxItems, HIST_MAX_ITEMS, Math.floor(HIST_MAX_BYTES / Math.max(1, v.length)));
  if (v.length > MAX_VALUE || n < 1) { console.error('history: item too big', name, v.length); return false; }
  const k = 'apollo:hist:' + name;
  await redis('LPUSH', k, v); await redis('LTRIM', k, '0', String(n - 1)); await redis('EXPIRE', k, String(HIST_TTL_S));
  return true;
}
export async function readHistory(name, count = 100) {
  if (!sharedEnabled()) return [];
  return ((await redis('LRANGE', 'apollo:hist:' + name, '0', String(count - 1))) || []).map(x => JSON.parse(x));
}

/* ---------- πόσο χώρο πιάνει η βάση (για /api/cache-health και τον εβδομαδιαίο έλεγχο) ---------- */
export async function health() {
  if (!sharedEnabled()) return { enabled: false };
  const keys = []; let cur = '0';
  do { const [c, ks] = await redis('SCAN', cur, 'COUNT', '200'); cur = c; keys.push(...ks); } while (cur !== '0' && keys.length < 5000);
  let bytes = 0; const big = [];
  for (const k of keys.slice(0, 500)) {
    const b = +(await redis('MEMORY', 'USAGE', k).catch(() => null)) || +(await redis('STRLEN', k).catch(() => 0)) || 0;
    bytes += b; big.push([k, b]);
  }
  const mb = bytes / 1048576;
  return { enabled: true, keys: keys.length, mb: Math.round(mb * 100) / 100, limitMb: LIMIT_MB, pct: Math.round(mb / LIMIT_MB * 1000) / 10,
    unknown: keys.filter(k => !k.startsWith('apollo:hist:') && !k.startsWith('apollo:rl:') && !ALLOWED.some(x => k === 'apollo:' + x || k === 'apollo:lock:' + x)),
    largest: big.sort((a, b) => b[1] - a[1]).slice(0, 10).map(([k, b]) => ({ key: k, kb: Math.round(b / 102.4) / 10 })) };
}

/* ---------- απλή ανάγνωση/εγγραφή JSON (μόνο κλειδιά του ALLOWED, έως MAX_VALUE, λήξη 2 ημέρες) ---------- */
const local = new Map(); // χωρίς Redis: μνήμη του αντιγράφου
export async function getJSON(key) {
  if (!allowed(key)) throw new Error('key not allowed ' + key);
  if (!sharedEnabled()) return local.get(key) ?? null;
  return read(key);
}
export async function setJSON(key, val, ttlS = 172800) {
  if (!allowed(key)) throw new Error('key not allowed ' + key);
  if (!sharedEnabled()) { local.set(key, val); return true; }
  const v = JSON.stringify(val);
  if (v.length > MAX_VALUE) { console.error('setJSON: value too big', key, v.length); return false; }
  await redis('SET', 'apollo:' + key, v, 'EX', String(ttlS));
  return true;
}
export async function lockTTL(key) { return sharedEnabled() ? redis('TTL', 'apollo:lock:' + key).catch(e => e.message) : null; }

/* ---------- όριο αιτημάτων (π.χ. φόρμα επικοινωνίας): έως max ανά windowS για κάθε id (το IP αποθηκεύεται ως hash) ---------- */
export async function rateLimit(name, id, max, windowS) {
  if (!sharedEnabled()) return true;
  const { createHash } = await import('node:crypto');
  const k = 'apollo:rl:' + name + ':' + createHash('sha256').update(String(id)).digest('hex').slice(0, 16);
  const n = await redis('INCR', k);
  if (n === 1) await redis('EXPIRE', k, String(windowS));
  return n <= max;
}
