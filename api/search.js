// Pornindex video search proxy.
// The browser calls /api/search on our own domain; we call Eporner's
// free API server-side. This keeps search working even when a visitor's
// adblocker or DNS blocks eporner.com directly. Nothing is hosted here.
const ALLOWED = ['query', 'per_page', 'page', 'thumbsize', 'order', 'gay', 'lq', 'fields'];

export default async function handler(req, res) {
  const params = new URLSearchParams({ format: 'json' });
  for (const key of ALLOWED) {
    const value = req.query[key];
    if (value !== undefined) params.set(key, String(value).slice(0, 200));
  }
  if (!params.get('query')) {
    res.status(400).json({ error: 'query required' });
    return;
  }
  try {
    const upstream = await fetch(
      'https://www.eporner.com/api/v2/video/search/?' + params,
      { headers: { 'user-agent': 'Pornindex/1.0 (+https://pornindex-three.vercel.app/)' } }
    );
    if (!upstream.ok) {
      res.status(502).json({ error: 'source returned ' + upstream.status });
      return;
    }
    const data = await upstream.json();
    res.setHeader('cache-control', 'public, s-maxage=300, stale-while-revalidate=600');
    res.status(200).json(data);
  } catch (e) {
    res.status(502).json({ error: 'source unreachable' });
  }
}
