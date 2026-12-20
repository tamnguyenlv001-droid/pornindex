// Pornindex PornTrex tiles: their public RSS feed (newest videos),
// parsed server-side. Titles + thumbnails + video IDs for our embed.
export default async function handler(req, res) {
  try {
    const upstream = await fetch('https://www.porntrex.com/rss/', {
      headers: { 'user-agent': 'Pornindex/1.0' },
    });
    const xml = await upstream.text();
    const bad = /\b(teen|teeny|underage|schoolgirl|leaked)\b/i;
    const videos = [];
    for (const item of xml.split('<item>').slice(1)) {
      const title = (item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]>/) || [])[1]?.trim() || '';
      const link = (item.match(/<link>([^<]+)<\/link>/) || [])[1] || '';
      const id = (link.match(/\/video\/(\d+)\//) || [])[1] || '';
      const thumb = (item.match(/<img src="([^"]+)"/) || [])[1] || '';
      if (!id || !title || bad.test(title)) continue;
      const tags = [...new Set(title.toLowerCase().replace(/[^a-z0-9 ]/g, ' ')
        .split(/\s+/).filter(w => w.length > 3))].slice(0, 6);
      videos.push({ id, title, thumb: thumb.startsWith('//') ? 'https:' + thumb : thumb, tags });
    }
    res.setHeader('cache-control', 'public, s-maxage=1800, stale-while-revalidate=600');
    res.status(200).json({ videos });
  } catch (e) {
    res.status(502).json({ videos: [], error: 'source unreachable' });
  }
}
