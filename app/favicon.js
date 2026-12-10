'use client';
import { useState } from 'react';

export const host = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return url; } };
export const safeHref = url => (/^\s*(javascript|data|vbscript):/i.test(url) ? '#' : url);

// Site icon, first that loads: the icon saved with the link → Google's icon service → the site's /favicon.ico
// → a coloured letter. (The extension used Chrome's own favicon cache, which a website can't read.)
export function Favicon({ url, icon }) {
  let u; try { u = new URL(url); } catch {}
  const web = u?.protocol.startsWith('http');
  const srcs = [icon?.startsWith('http') && icon, web && `https://www.google.com/s2/favicons?domain=${u.hostname}&sz=64`,
    web && `${u.origin}/favicon.ico`].filter(Boolean);
  const [i, setI] = useState(0);
  // Google answers sites it doesn't know with a 16px grey globe instead of an error: skip that like an error.
  const globe = e => { if (srcs[i].includes('/s2/favicons') && e.currentTarget.naturalWidth <= 16) setI(i + 1); };
  if (i < srcs.length) return <img className="favimg" alt="" loading="lazy" decoding="async" width="20" height="20" src={srcs[i]} onLoad={globe} onError={() => setI(i + 1)} />;
  const name = u?.hostname.replace(/^www\./, '') || '?';
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 0);
  return <span className="favimg letter" style={{ background: `hsl(${hue} 60% 92%)`, color: `hsl(${hue} 55% 35%)` }}>{name[0].toUpperCase()}</span>;
}
