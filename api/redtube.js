// Pornindex RedTube tile proxy (Vercel function).
// RedTube's public API sends no CORS header, so the browser cannot call
// it directly. This fetches it server-side on our own domain instead.
export default async function handler(req, res) {
  const search = String(req.query.search || '').slice(0, 80);
  const page = Math.min(100, Math.max(1, parseInt(req.query.page || '1', 10) || 1));
  if (!search) {
    res.status(200).json({ videos: [], count: 0 });
    return;
  }
  const api = 'https://api.redtube.com/?' + new URLSearchParams({
    data: 'redtube.Videos.searchVideos', output: 'json',
    search, page: String(page), thumbsize: 'big', ordering: 'rating',
  });
  try {
    const upstream = await fetch(api, { headers: { 'user-agent': 'Pornindex/1.0' } });
    const body = await upstream.text();
    res.setHeader('content-type', 'application/json; charset=utf-8');
    res.setHeader('cache-control', 'public, s-maxage=3600, stale-while-revalidate=600');
    res.status(upstream.status).send(body);
  } catch (e) {
    res.status(502).json({ videos: [], count: 0, error: 'source unreachable' });
  }
}
