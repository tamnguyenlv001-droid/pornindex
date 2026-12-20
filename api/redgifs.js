// Pornindex RedGIFs feed proxy (Vercel function).
// RedGIFs' temporary token is bound to the requesting IP + User-Agent,
// so the token and the feed must be fetched together, server-side, with
// the same UA. The browser only calls /api/redgifs on our own domain.
// Clips still stream from RedGIFs' embed player; nothing is hosted here.
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

export default async function handler(req, res) {
  const kind = String(req.query.kind || 'trending');
  const q = String(req.query.q || '').slice(0, 80);
  const page = Math.min(20, Math.max(1, parseInt(req.query.page || '1', 10) || 1));
  const urls = q
    ? [
        'https://api.redgifs.com/v2/gifs/search?query=' + encodeURIComponent(q) + '&count=30&order=trending&page=' + page,
        'https://api.redgifs.com/v2/gifs/search?search_text=' + encodeURIComponent(q) + '&count=30&order=trending&page=' + page,
      ]
    : kind === 'foryou'
      ? [
          'https://api.redgifs.com/v2/feeds/for-you?count=30&page=' + page,
          'https://api.redgifs.com/v2/feeds/trending/established?count=30&page=' + (page + 1),
          'https://api.redgifs.com/v2/gifs/trending?count=30&page=' + (page + 1),
        ]
      : [
          'https://api.redgifs.com/v2/feeds/trending/popular?count=30&page=' + page,
          'https://api.redgifs.com/v2/gifs/trending?count=30&page=' + page,
        ];
  try {
    const tokRes = await fetch('https://api.redgifs.com/v2/auth/temporary', { headers: { 'user-agent': UA } });
    const tok = (await tokRes.json()).token;
    const tried = [];
    for (const url of urls) {
      const upstream = await fetch(url, { headers: { 'user-agent': UA, authorization: 'Bearer ' + tok } });
      const data = await upstream.json().catch(() => ({}));
      const gifs = data.gifs || [];
      tried.push(upstream.status + ':' + gifs.length);
      if (gifs.length) {
        res.setHeader('cache-control', 'public, s-maxage=300, stale-while-revalidate=600');
        res.status(200).json({
          gifs: gifs.map((g) => ({
            id: g.id, views: g.views, likes: g.likes, userName: g.userName,
            tags: g.tags, duration: g.duration, width: g.width, height: g.height,
          })),
        });
        return;
      }
    }
    res.status(200).json({ gifs: [], tried });
  } catch (e) {
    res.status(502).json({ gifs: [], error: 'source unreachable' });
  }
}
