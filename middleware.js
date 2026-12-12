/* Vercel Routing Middleware: η αρχική (/) ανοίγει στα αγγλικά (/en/) για επισκέπτες εκτός Ελλάδας.
   - Η χώρα έρχεται από το Vercel (κεφαλίδα x-vercel-ip-country).
   - Αν ο επισκέπτης έχει διαλέξει γλώσσα (cookie apollo_lang, μπαίνει από το κουμπί γλώσσας), ισχύει αυτή.
   - Οι μηχανές αναζήτησης δεν ανακατευθύνονται, ώστε να βρίσκουν και τις δύο γλώσσες (hreflang). */
export const config = { matcher: ['/'] };

const GREEK = ['GR'];
const BOT = /bot|crawl|spider|slurp|bing|google|yandex|duckduck|baidu|facebookexternalhit|twitterbot|linkedinbot|embedly|preview/i;

export default function middleware(request) {
  const cookie = request.headers.get('cookie') || '';
  const chosen = (cookie.match(/(?:^|;\s*)apollo_lang=(el|en)/) || [])[1];
  if (chosen === 'el') return;
  if (chosen === 'en') return Response.redirect(new URL('/en/', request.url), 302);

  if (BOT.test(request.headers.get('user-agent') || '')) return;
  const country = (request.headers.get('x-vercel-ip-country') || '').toUpperCase();
  if (country && !GREEK.includes(country)) {
    return new Response(null, { status: 302, headers: { Location: new URL('/en/', request.url).toString(), 'Cache-Control': 'private, no-store', Vary: 'Cookie' } });
  }
}
