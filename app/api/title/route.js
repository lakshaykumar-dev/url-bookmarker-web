// GET /api/title?url=… → { title, icon }. Reads the page server-side (a browser can't, because of CORS).
// Only for signed-in users, only public http(s) addresses, 5 s and 512 KB at most.
import { lookup } from 'node:dns/promises';
import { createClient } from '@supabase/supabase-js';
import { parseTitle, parseIcon, isPrivate } from '../../../lib/title';

const sb = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_KEY);
const none = (status = 200, error) => Response.json(error ? { title: null, error } : { title: null }, { status });

export async function GET(request) {
  const token = request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token || (await sb.auth.getUser(token)).error) return none(401, 'Sign in first.');

  let url;
  try { url = new URL(new URL(request.url).searchParams.get('url') || ''); } catch { return none(400, 'Not a web address.'); }
  try {
    for (let hop = 0; hop < 5; hop++) {
      if (!/^https?:$/.test(url.protocol) || url.username || url.password) return none(400, 'Not a web address.');
      // ponytail: checks DNS once before fetching; a host that re-resolves to a private IP in between gets through. Pin the IP if this ever fetches more than titles.
      const host = url.hostname.replace(/^\[|\]$/g, '');
      const addrs = await lookup(host, { all: true });
      if (!addrs.length || addrs.some(a => isPrivate(a.address))) return none(400, 'That address is not public.');
      const r = await fetch(url, {
        redirect: 'manual', signal: AbortSignal.timeout(5000),
        headers: { 'user-agent': 'Mozilla/5.0 (compatible; BookmarksTitle/1.0)', accept: 'text/html,application/xhtml+xml', 'accept-language': 'en' },
      });
      const next = r.status >= 300 && r.status < 400 && r.headers.get('location');
      if (next) { url = new URL(next, url); continue; }
      if (!r.ok || !/html/i.test(r.headers.get('content-type') || '')) return none();
      // The title is near the top: read at most 512 KB.
      const reader = r.body.getReader(), dec = new TextDecoder();
      let html = '';
      while (html.length < 512 * 1024) {
        const { done, value } = await reader.read();
        if (done) break;
        html += dec.decode(value, { stream: true });
        if (/<\/head>/i.test(html)) break;
      }
      reader.cancel().catch(() => {});
      return Response.json({ title: parseTitle(html), icon: parseIcon(html, url) }, { headers: { 'cache-control': 'private, max-age=3600' } });
    }
    return none();
  } catch {
    return none(); // unreachable, timed out, or no such host: the link keeps its address as the title
  }
}
