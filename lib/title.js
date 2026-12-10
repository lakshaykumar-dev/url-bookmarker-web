// Page title from a page's HTML, and the address checks the /api/title route uses.
import net from 'node:net';

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ndash: '–', mdash: '—', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', middot: '·', bull: '•', copy: '©', reg: '®', trade: '™' };
const decode = s => s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
  if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : Number(e.slice(1)); try { return String.fromCodePoint(n); } catch { return m; } }
  return ENTITIES[e.toLowerCase()] ?? m;
});
const clean = s => decode(s).replace(/\s+/g, ' ').trim().slice(0, 300);

// og:title first (sites often put "Page | Site" in <title> and the plain name in og:title), then <title>.
export function parseTitle(html) {
  for (const tag of html.match(/<meta\b[^>]*>/gi) || []) {
    if (!/(?:property|name)\s*=\s*["']?(?:og:title|twitter:title)["'\s>]/i.test(tag)) continue;
    const c = tag.match(/content\s*=\s*"([^"]*)"|content\s*=\s*'([^']*)'/i);
    const t = c && clean(c[1] ?? c[2]);
    if (t) return t;
  }
  const t = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  return (t && clean(t[1])) || null;
}

// The page's own icon: apple-touch-icon (big and sharp) first, then rel="icon". Absolute http(s) address or null.
export function parseIcon(html, base) {
  const links = (html.match(/<link\b[^>]*>/gi) || []).map(tag => ({
    rel: (tag.match(/rel\s*=\s*["']?([^"'>]+)/i)?.[1] || '').toLowerCase(),
    href: tag.match(/href\s*=\s*"([^"]*)"|href\s*=\s*'([^']*)'|href\s*=\s*([^\s>]+)/i)?.slice(1).find(x => x != null),
  })).filter(l => l.href && /(^|\s)(icon|apple-touch-icon)(\s|$)/.test(l.rel));
  const pick = links.find(l => l.rel.includes('apple-touch-icon')) || links.find(l => /(^|\s)icon(\s|$)/.test(l.rel));
  if (!pick) return null;
  try { const u = new URL(decode(pick.href.trim()), base); return /^https?:$/.test(u.protocol) ? u.href : null; } catch { return null; }
}

// Addresses inside a network (localhost, home routers, cloud metadata): never fetched for a stranger's URL.
export function isPrivate(ip) {
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    const mapped = v.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivate(mapped[1]);
    return v === '::' || v === '::1' || /^f[cd]/.test(v) || /^fe[89ab]/.test(v);
  }
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
}
