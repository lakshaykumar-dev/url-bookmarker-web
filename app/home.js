'use client';
// Home: photo slideshow behind every view, greeting, clock, Google search, frequently used, world clocks.
import { useEffect, useState } from 'react';
import { I } from '../lib/icons';
import { Favicon, host, safeHref } from './favicon';

// Built-in photos from Unsplash collection 1263731 (the extension's list).
const PHOTOS = [
  ['photo-1581701561598-d78d4f564829', 'ocean-waves-crashing-on-shore-G_Llmg7o8eo'],
  ['photo-1481018592018-a0ba374d1e4f', 'a-large-building-on-a-foggy-night-eiOCOsKjgDE'],
  ['photo-1538947378928-4561e14354fe', 'archictetural-photography-road-5lgC0sAa6Gg'],
  ['photo-1704739324680-c1ceac015f32', 'a-snow-covered-forest-with-a-sunset-in-the-background-q9-YNofpxVI'],
  ['photo-1547171011-b095a962dd34', 'pine-trees-U7-jcQlVH7E'],
  ['photo-1639846002840-7cb39e6fe149', 'a-snowy-landscape-with-trees-covered-in-snow-vB6y_XU-arE'],
  ['photo-1608990953596-7d3412dbcfa5', 'person-walking-on-snow-covered-ground-near-bare-trees-during-daytime-45z2v93A_ww'],
  ['photo-1675013888017-6d4c99b70eb1', 'a-group-of-trees-covered-in-snow-on-a-hill-B8URe1S8HAA'],
  ['photo-1658054041772-f3aedb276eda', 'a-couple-trees-in-a-snowy-area-4rEim8tVq_U'],
  ['photo-1735985953781-cf64e230a950', 'a-lone-tree-in-the-middle-of-a-snowy-field-Dv4bkubAhSk'],
  ['photo-1613574125920-1f9bf3d7d41e', 'green-pine-trees-covered-with-snow-during-daytime-0uwsCRS-Py0'],
  ['photo-1697814174264-9229edc5184f', 'a-car-driving-down-a-road-surrounded-by-trees-r0qCOLWFsIU'],
  ['photo-1657920217095-60d43aae6756', 'a-field-of-flowers-with-a-mountain-in-the-background-myFHvpwtEvs'],
  ['photo-1640900067523-5e681d34d51c', 'a-group-of-pine-trees-covered-in-snow-qo-5W5yLnRA'],
  ['photo-1738081359154-44d50176b2d0', 'a-snow-covered-forest-filled-with-lots-of-trees-95iZ2UVvv0A'],
  ['photo-1632411316884-3f9bcff1c23c', 'a-couple-of-trees-that-are-standing-in-the-snow-GwU4seaTEuo'],
  ['photo-1572287017457-c81dffd012df', 'photo-of-white-trees-nzRw_dPajGc'],
  ['photo-1549146050-a0586b6e6c81', 'aerial-photography-of-snow-covered-pine-trees-during-daytime-slBgGBQvso8'],
].map(([id, slug]) => ({
  url: `https://images.unsplash.com/${id}?auto=format&fit=crop&crop=entropy&w=2400&h=1350&q=80`,
  page: `https://unsplash.com/photos/${slug}?utm_source=url_bookmarker&utm_medium=referral`,
}));
const DEFAULT_ZONES = [
  { label: 'India', tz: 'Asia/Kolkata' },
  { label: 'US Central', tz: 'America/Chicago' },
  { label: 'Israel', tz: 'Asia/Jerusalem' },
];

// How bright the photo is (0 dark, 1 white), from a tiny copy of it. Bright photos get a darker veil (--dim)
// so frosted panes and their text keep enough contrast.
function dimFor(img) {
  try {
    const c = document.createElement('canvas');
    c.width = 32; c.height = 18;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0, 32, 18);
    const d = x.getImageData(0, 0, 32, 18).data;
    let sum = 0;
    for (let k = 0; k < d.length; k += 4) sum += (0.2126 * d[k] + 0.7152 * d[k + 1] + 0.0722 * d[k + 2]) / 255;
    const lum = sum / (d.length / 4);
    document.documentElement.style.setProperty('--dim', Math.min(0.4, Math.max(0, (lum - 0.3) * 0.9)).toFixed(2));
  } catch {} // can't read it: keep the default veil
}

// Slideshow state lives above the views, since the photo sits behind all of them.
// Interval and pause are this device's own (localStorage), like in the extension.
export function useSlideshow() {
  const [layers, setLayers] = useState({ a: '', b: '', on: 'a', i: -1 });
  const [opts, setOpts] = useState({ interval: 60, paused: false });
  const go = i => {
    const n = (i + PHOTOS.length) % PHOTOS.length, img = new Image();
    img.crossOrigin = 'anonymous'; // Unsplash allows it, so the photo's brightness can be read below
    img.onload = () => { dimFor(img); setLayers(l => (l.on === 'a' ? { ...l, b: PHOTOS[n].url, on: 'b', i: n } : { ...l, a: PHOTOS[n].url, on: 'a', i: n })); };
    img.onerror = () => go(n + 1);
    img.src = PHOTOS[n].url;
  };
  useEffect(() => {
    try { setOpts(o => ({ ...o, ...JSON.parse(localStorage.getItem('slideshow') || '{}') })); } catch {}
    go(Math.floor(Math.random() * PHOTOS.length));
  }, []);
  useEffect(() => {
    if (opts.paused || layers.i < 0) return;
    const t = setTimeout(() => (document.hidden ? setLayers(l => ({ ...l })) : go(layers.i + 1)), opts.interval * 1000);
    return () => clearTimeout(t);
  }, [layers, opts]);
  const setOpt = patch => setOpts(o => { const n = { ...o, ...patch }; localStorage.setItem('slideshow', JSON.stringify(n)); return n; });
  return { layers, opts, setOpt, prev: () => go(layers.i - 1), next: () => go(layers.i + 1), credit: PHOTOS[layers.i]?.page };
}

export function PhotoBg({ show }) {
  const { a, b, on } = show.layers;
  return (
    <div className="page-bg" aria-hidden="true">
      <div className={`bg${on === 'a' && a ? ' on' : ''}`} style={{ backgroundImage: a && `url("${a}")` }} />
      <div className={`bg${on === 'b' && b ? ' on' : ''}`} style={{ backgroundImage: b && `url("${b}")` }} />
      <div className="shade" />
    </div>
  );
}

// ---------- Clocks ----------
const fmt = (tz, opts) => new Intl.DateTimeFormat('en-US', { timeZone: tz, ...opts });
const partsIn = tz => Object.fromEntries(fmt(tz, {
  year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', hourCycle: 'h23', timeZoneName: 'short',
}).formatToParts(new Date()).map(p => [p.type, p.value]));
function zoneInfo(tz) {
  const p = partsIn(tz), local = partsIn(undefined);
  const asUTC = q => Date.UTC(q.year, q.month - 1, q.day, q.hour, q.minute);
  const diffMin = Math.round((asUTC(p) - asUTC(local)) / 60000);
  const dayDiff = Math.round((Date.UTC(p.year, p.month - 1, p.day) - Date.UTC(local.year, local.month - 1, local.day)) / 864e5);
  const abs = Math.abs(diffMin), h = Math.floor(abs / 60), m = abs % 60;
  return {
    time: fmt(tz, { hour: 'numeric', minute: '2-digit' }).format(new Date()),
    abbr: tz === 'Asia/Kolkata' ? 'IST' : tz === 'Asia/Jerusalem' ? (p.timeZoneName === 'GMT+3' ? 'IDT' : 'IST') : p.timeZoneName,
    day: ['Yesterday', 'Today', 'Tomorrow'][dayDiff + 1] ?? '',
    offset: diffMin === 0 ? 'Same as you' : `${diffMin > 0 ? '+' : '−'}${h ? `${h}h` : ''}${m ? ` ${m}m` : ''}`.trim(),
  };
}
const validTz = tz => { try { fmt(tz); return true; } catch { return false; } };
const cityOf = tz => tz.split('/').pop().replace(/_/g, ' ');

export default function Home({ data, update, show, top, track, forget, toast }) {
  const [now, setNow] = useState(null);
  const [settings, setSettings] = useState(false);
  const [tzInput, setTzInput] = useState('');
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(t); }, []);
  const zones = (Array.isArray(data.zones) ? data.zones : DEFAULT_ZONES).filter(z => z && validTz(z.tz));
  const saveZones = list => update(() => ({ zones: list }));
  const allZones = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  const addZone = () => {
    const q = tzInput.trim().toLowerCase().replace(/ /g, '_');
    if (!q) return;
    const tz = allZones.find(z => z.toLowerCase() === q) || allZones.find(z => cityOf(z).toLowerCase().replace(/ /g, '_') === q);
    if (!tz) return toast('Pick a time zone from the list, e.g. Europe/London');
    if (zones.some(z => z.tz === tz)) return toast(`${cityOf(tz)} is already there`);
    saveZones([...zones, { label: cityOf(tz), tz }]);
    setTzInput('');
  };

  if (!now) return <section className="home" />;
  const [hm, ampm] = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }).split(' ');
  const hr = now.getHours();
  const greet = (hr < 5 ? 'Good night' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening') + (data.name ? `, ${data.name}` : '');

  return (
    <section className="home">
      <div className="home-content">
        <div className="greet">{greet}</div>
        <div className="big-time">{hm} <span>{ampm}</span></div>
        <div className="big-date">{now.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' })}</div>
        <form className="web-search" action="https://www.google.com/search" method="get" target="_blank" role="search"
          onSubmit={e => setTimeout(() => e.target.reset())}>
          <I n="search" />
          <input name="q" type="search" autoComplete="off" placeholder="Search Google" aria-label="Search Google" required />
        </form>
        {!!top.length && (
          <div className="frequent">
            <div className="fq-label">Frequently used</div>
            <div className="fq-list">
              {top.map(b => {
                const name = b.title || host(b.url);
                return (
                  <div className="fq" key={b.url}>
                    <a href={safeHref(b.url)} target="_blank" rel="noopener" title={`${name}\n${b.url}`} onClick={() => track(b.url)} onAuxClick={e => e.button === 1 && track(b.url)}>
                      <span className="fq-icon"><Favicon url={b.url} icon={b.icon} /></span>
                      <span className="fq-name">{name}</span>
                    </a>
                    <button className="fq-x" type="button" title="Remove from Frequently used" onClick={() => forget(b.url, name)}><I n="x" /></button>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <div className="zones">
          {zones.map(z => [z, zoneInfo(z.tz)]).filter(([, i]) => i.offset !== 'Same as you').map(([z, info]) => (
            <div className="zone" key={z.tz}>
              <div className="zone-top"><span>{z.label}</span><span className="abbr">{info.abbr}</span></div>
              <div className="zone-time">{info.time}</div>
              <div className="zone-meta">{info.day} · {info.offset}</div>
            </div>
          ))}
        </div>
      </div>
      <div className="home-bar">
        <a className="credit" href={show.credit} target="_blank" rel="noopener">Photo on Unsplash</a>
        <div className="home-tools">
          <span className="dev-credit">Developed by Lakshay</span>
          <button className="glass-btn" title="Previous photo" onClick={show.prev}><I n="left" /></button>
          <button className="glass-btn" title={show.opts.paused ? 'Resume slideshow' : 'Pause slideshow'} aria-pressed={show.opts.paused}
            onClick={() => show.setOpt({ paused: !show.opts.paused })}><I n={show.opts.paused ? 'play' : 'pause'} /></button>
          <button className="glass-btn" title="Next photo" onClick={show.next}><I n="right" /></button>
          <button className="glass-btn" title="Home settings" data-panel-btn onClick={() => setSettings(s => !s)}><I n="sliders" /></button>
        </div>
      </div>
      {settings && (
        <form className="home-settings" id="homeSettings" data-panel onSubmit={e => { e.preventDefault(); setSettings(false); }}>
          <div className="hs-col">
            <strong>Home</strong>
            <label><span className="lbl">Your name <span className="opt">shown in the greeting</span></span>
              <input autoComplete="off" maxLength={40} placeholder="e.g. Lakshay" defaultValue={data.name}
                onBlur={e => e.target.value.trim() !== data.name && update(() => ({ name: e.target.value.trim() }))} />
            </label>
            <div className="hs-zones">
              <span className="hs-title">World clocks <span className="opt">changes apply at once</span></span>
              <ul id="hsZones">
                {zones.map((z, i) => (
                  <li key={z.tz}>
                    <input defaultValue={z.label} maxLength={30} title={z.tz} aria-label={`Name for ${z.tz}`}
                      onBlur={e => e.target.value.trim() !== z.label && saveZones(zones.map((x, j) => (j === i ? { ...x, label: e.target.value.trim() || cityOf(x.tz) } : x)))} />
                    <span className="tz">{zoneInfo(z.tz).abbr}</span>
                    <button type="button" className="icon-btn danger" title={`Remove ${z.label}`} onClick={() => saveZones(zones.filter((_, j) => j !== i))}><I n="trash" /></button>
                  </li>
                ))}
              </ul>
              <div className="hs-add">
                <input list="tzList" autoComplete="off" placeholder="Add a city, e.g. London" aria-label="Add a time zone" value={tzInput}
                  onChange={e => setTzInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addZone(); } }} />
                <button className="btn small" type="button" onClick={addZone}>Add</button>
              </div>
              <datalist id="tzList">{allZones.map(tz => <option key={tz} value={tz} />)}</datalist>
            </div>
          </div>
          <div className="hs-col">
            <strong>Slideshow</strong>
            <label>Change photo every
              <select value={show.opts.interval} onChange={e => show.setOpt({ interval: Number(e.target.value) })}>
                {[[15, '15 seconds'], [30, '30 seconds'], [60, '1 minute'], [300, '5 minutes'], [900, '15 minutes'], [3600, '1 hour']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
            <button className="btn small primary-btn" type="submit">Done</button>
          </div>
        </form>
      )}
    </section>
  );
}
