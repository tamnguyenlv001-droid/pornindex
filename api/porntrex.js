// Pornindex PornTrex tiles: their public RSS feeds (newest + categories),
// parsed server-side. ~12 per feed, combined + deduped to 100 tiles.
const FEEDS = ['', 'categories/anal/', 'categories/asian/', 'categories/milf/',
  'categories/lesbian/', 'categories/amateur/', 'categories/blonde/',
  'categories/brunette/', 'categories/big-tits/', 'categories/big-ass/',
  'categories/blowjob/', 'categories/creampie/', 'categories/ebony/',
  'categories/latina/', 'categories/mature/', 'categories/pov/',
  'categories/threesome/'];
export default async function handler(req, res) {
  try {
    const bad = /teen|underage|schoolgirl|leaked/i;
    const seen = new Set();
    const videos = [];
    const xmls = await Promise.all(FEEDS.map(async f => {
      try {
        const r = await fetch('https://www.porntrex.com/rss/' + f, {
          headers: { 'user-agent': 'Pornindex/1.0' },
        });
        return r.ok ? await r.text() : '';
      } catch (e) { return ''; }
    }));
    for (const xml of xmls) {
      for (const item of xml.split('<item>').slice(1)) {
        const title = (item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]>/) || [])[1]?.trim() || '';
        const link = (item.match(/<link>([^<]+)<\/link>/) || [])[1] || '';
        const id = (link.match(/\/video\/(\d+)\//) || [])[1] || '';
        const thumb = (item.match(/<img src="([^"]+)"/) || [])[1] || '';
        if (!id || !title || bad.test(title) || seen.has(id)) continue;
        seen.add(id);
        const tags = [...new Set(title.toLowerCase().replace(/[^a-z0-9 ]/g, ' ')
          .split(/\s+/).filter(w => w.length > 3))].slice(0, 6);
        const dist=(title.split(' - ')[0]||'').trim(); const distributor=(title.includes(' - ')&&dist.length<=32&&!/\s{2,}/.test(dist))?dist:'';
        videos.push({ id, title, distributor, thumb: thumb.startsWith('//') ? 'https:' + thumb : thumb, tags });
        if (videos.length >= 100) break;
      }
      if (videos.length >= 100) break;
    }
    res.setHeader('cache-control', 'public, s-maxage=1800, stale-while-revalidate=600');
    res.status(200).json({ videos });
  } catch (e) {
    res.status(502).json({ videos: [], error: 'source unreachable' });
  }
}
