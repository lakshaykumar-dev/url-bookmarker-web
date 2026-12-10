'use client';
// Home: greeting and time, Frequently used, recently saved, world clocks, and one framed photo on wide screens.
import { useEffect, useState } from 'react';
import { I } from '../lib/icons';
import { Favicon, host, safeHref } from './favicon';

// Built-in photos from Unsplash collection 1263731 (the extension's list). Loaded at frame size, not full screen.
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
  url: `https://images.unsplash.com/${id}?auto=format&fit=crop&crop=entropy&w=720&h=900&q=75`,
  page: `https://unsplash.com/photos/${slug}?utm_source=url_bookmarker&utm_medium=referral`,
}));
const DEFAULT_ZONES = [
  { label: 'India', tz: 'Asia/Kolkata' },
  { label: 'US Central', tz: 'America/Chicago' },
  { label: 'Israel', tz: 'Asia/Jerusalem' },
];

// The photo frame only exists on wide screens, so phones never download it. Interval and pause are this device's own.
// With reduced motion on, it starts paused (no picture changing by itself) unless you un-pause it.
function useSlideshow() {
  const [i, setI] = useState(-1);
  const [opts, setOpts] = useState({ interval: 60, paused: false });
  useEffect(() => {
    if (!matchMedia('(min-width: 1101px)').matches) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    try { setOpts(o => ({ ...o, paused: still, ...JSON.parse(localStorage.getItem('slideshow') || '{}') })); } catch {}
    setI(Math.floor(Math.random() * PHOTOS.length));
  }, []);
  useEffect(() => {
    if (opts.paused || i < 0) return;
    const t = setTimeout(() => !document.hidden && setI(n => (n + 1) % PHOTOS.length), opts.interval * 1000);
    return () => clearTimeout(t);
  }, [i, opts]);
  const setOpt = patch => setOpts(o => { const n = { ...o, ...patch }; localStorage.setItem('slideshow', JSON.stringify(n)); return n; });
  return { photo: PHOTOS[i], opts, setOpt, prev: () => setI(n => (n - 1 + PHOTOS.length) % PHOTOS.length), next: () => setI(n => (n + 1) % PHOTOS.length) };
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

export default function Home({ data, update, top, track, forget, toast, openAdd, openImport, loaded, children }) {
  const [now, setNow] = useState(null);
  const [settings, setSettings] = useState(false);
  const [tzInput, setTzInput] = useState('');
  const show = useSlideshow();
  // The time shows minutes, so checking every 15 s is plenty.
  useEffect(() => { setNow(new Date()); const t = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(t); }, []);
  useEffect(() => {
    if (!settings) return;
    const key = e => e.key === 'Escape' && setSettings(false);
    const down = e => !e.target.closest('[data-panel], [data-panel-btn]') && setSettings(false);
    document.addEventListener('keydown', key);
    document.addEventListener('pointerdown', down);
    return () => { document.removeEventListener('keydown', key); document.removeEventListener('pointerdown', down); };
  }, [settings]);
  const zones = (Array.isArray(data.zones) ? data.zones : DEFAULT_ZONES).filter(z => z && validTz(z.tz));
  const saveZones = list => update(() => ({ zones: list }));
  const allZones = settings && typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  const addZone = () => {
    const q = tzInput.trim().toLowerCase().replace(/ /g, '_');
    if (!q) return;
    const tz = allZones.find(z => z.toLowerCase() === q) || allZones.find(z => cityOf(z).toLowerCase().replace(/ /g, '_') === q);
    if (!tz) return toast('Pick a time zone from the list, for example Europe/London');
    if (zones.some(z => z.tz === tz)) return toast(`${cityOf(tz)} is already there`);
    saveZones([...zones, { label: cityOf(tz), tz }]);
    setTzInput('');
  };

  if (!now) return <section className="home" />;
  const hr = now.getHours();
  const greet = (hr < 5 ? 'Good night' : hr < 12 ? 'Good morning' : hr < 17 ? 'Good afternoon' : 'Good evening') + (data.name ? `, ${data.name}` : '');
  const others = zones.map(z => [z, zoneInfo(z.tz)]).filter(([, i]) => i.offset !== 'Same as you');
  const empty = loaded && !data.bookmarks.length;

  return (
    <div className="home">
      <div className="home-main">
        <div className="hello">
          <h1>{greet}</h1>
          <div className="when"><b>{now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</b><span>{now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}</span></div>
          <button className="btn small ghost" data-panel-btn aria-expanded={settings} onClick={() => setSettings(s => !s)}><I n="sliders" /><span>Customize</span></button>
        </div>

        {empty && (
          <section className="start">
            <h2>Save your first link</h2>
            <p>Paste any web address and Bookmarks reads its title for you. On Android, install the app and choose <b>Share → Bookmarks</b> in any app. Already using the URL Bookmarker extension? Sign in with the same account and your links appear here, or import its .json export.</p>
            <div className="row">
              <button className="btn primary" onClick={openAdd}><I n="plus" /><span>Add link</span></button>
              <button className="btn" onClick={openImport}><I n="upload" /><span>Import a .json file</span></button>
            </div>
          </section>
        )}

        {!!top.length && (
          <section className="section">
            <h2>Frequently used <small>on this device</small></h2>
            <div className="fq-list">
              {top.map(b => {
                const name = b.title || host(b.url);
                return (
                  <div className="fq" key={b.url}>
                    <a href={safeHref(b.url)} target="_blank" rel="noopener" title={`${name}\n${b.url}`} onClick={() => track(b.url)} onAuxClick={e => e.button === 1 && track(b.url)}>
                      <span className="fq-icon"><Favicon url={b.url} icon={b.icon} /></span>
                      <span className="fq-name">{name}</span>
                    </a>
                    <button className="icon-btn fq-x" type="button" aria-label={`Remove ${name} from Frequently used`} title="Remove from Frequently used" onClick={() => forget(b.url, name)}><I n="x" /></button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {children}

        {!!others.length && (
          <section className="section">
            <h2>World clocks</h2>
            <ul className="zones">
              {others.map(([z, info]) => (
                <li key={z.tz}>
                  <span className="z-name">{z.label} · {info.abbr}</span>
                  <span className="z-time">{info.time}</span>
                  <span className="z-meta">{info.day} · {info.offset}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {show.photo && (
        <figure className="picture">
          <div className="frame"><img key={show.photo.url} src={show.photo.url} alt="" decoding="async" /></div>
          <figcaption>
            <a href={show.photo.page} target="_blank" rel="noopener">Photo on Unsplash</a>
            <span className="tools">
              <button className="icon-btn" aria-label="Previous photo" title="Previous photo" onClick={show.prev}><I n="left" /></button>
              <button className="icon-btn" aria-label={show.opts.paused ? 'Resume slideshow' : 'Pause slideshow'} title={show.opts.paused ? 'Resume slideshow' : 'Pause slideshow'}
                aria-pressed={show.opts.paused} onClick={() => show.setOpt({ paused: !show.opts.paused })}><I n={show.opts.paused ? 'play' : 'pause'} /></button>
              <button className="icon-btn" aria-label="Next photo" title="Next photo" onClick={show.next}><I n="right" /></button>
            </span>
          </figcaption>
        </figure>
      )}

      {settings && (
        <form className="panel wide" data-panel aria-labelledby="hs-h" onSubmit={e => { e.preventDefault(); setSettings(false); }}>
          <div className="col">
            <h2 id="hs-h" style={{ fontSize: 'var(--t4)' }}>Customize Home</h2>
            <label className="field"><span className="lbl">Your name <span className="opt">shown in the greeting</span></span>
              <input autoComplete="off" maxLength={40} placeholder="e.g. Lakshay" defaultValue={data.name}
                onBlur={e => e.target.value.trim() !== data.name && update(() => ({ name: e.target.value.trim() }))} />
            </label>
            <label className="field">Change the photo every
              <select value={show.opts.interval} onChange={e => show.setOpt({ interval: Number(e.target.value) })}>
                {[[15, '15 seconds'], [30, '30 seconds'], [60, '1 minute'], [300, '5 minutes'], [900, '15 minutes'], [3600, '1 hour']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </label>
          </div>
          <div className="col">
            <span className="lbl" style={{ fontWeight: 600 }}>World clocks <span className="opt">changes apply at once</span></span>
            <ul className="zone-list">
              {zones.map((z, i) => (
                <li key={z.tz} className="field">
                  <input defaultValue={z.label} maxLength={30} title={z.tz} aria-label={`Name for ${z.tz}`}
                    onBlur={e => e.target.value.trim() !== z.label && saveZones(zones.map((x, j) => (j === i ? { ...x, label: e.target.value.trim() || cityOf(x.tz) } : x)))} />
                  <span className="tz">{zoneInfo(z.tz).abbr}</span>
                  <button type="button" className="icon-btn danger" aria-label={`Remove ${z.label}`} title={`Remove ${z.label}`} onClick={() => saveZones(zones.filter((_, j) => j !== i))}><I n="trash" /></button>
                </li>
              ))}
            </ul>
            <div className="zone-add field">
              <input list="tzList" autoComplete="off" placeholder="Add a city, e.g. London" aria-label="Add a time zone" value={tzInput}
                onChange={e => setTzInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addZone(); } }} />
              <button className="btn" type="button" onClick={addZone}>Add</button>
            </div>
            <datalist id="tzList">{allZones.map(tz => <option key={tz} value={tz} />)}</datalist>
            <div className="panel-buttons"><button className="btn primary" type="submit">Done</button></div>
          </div>
        </form>
      )}
    </div>
  );
}
