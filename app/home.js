'use client';
// Home: greeting and time, then Frequently used and recently saved, with world clocks in a side rail (above the links on narrow screens).
import { useEffect, useRef, useState } from 'react';
import { I } from '../lib/icons';
import { Favicon, host, safeHref } from './favicon';
import { lineOf } from './page';

const DEFAULT_ZONES = [
  { label: 'India', tz: 'Asia/Kolkata' },
  { label: 'US Central', tz: 'America/Chicago' },
  { label: 'Israel', tz: 'Asia/Jerusalem' },
];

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

export default function Home({ data, update, top, track, forget, toast, openAdd, openImport, loaded, progressPct = 0, todosDone = 0, todosTotal = 0, children }) {
  const [now, setNow] = useState(null);
  const [settings, setSettings] = useState(false);
  const [tzInput, setTzInput] = useState('');
  const [motto, setMotto] = useState('Optimistic');
  const [quickUrl, setQuickUrl] = useState('');
  const [quickFolder, setQuickFolder] = useState('');
  const [folderOpen, setFolderOpen] = useState(false);
  const [quickTodo, setQuickTodo] = useState('');
  const folderDropRef = useRef();

  useEffect(() => {
    if (!folderOpen) return;
    const onDown = e => { if (!folderDropRef.current?.contains(e.target)) setFolderOpen(false); };
    const onKey = e => { if (e.key === 'Escape') setFolderOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [folderOpen]);
  // The time shows minutes, so checking every 15 s is plenty.
  useEffect(() => {
    setNow(new Date());
    try { const m = localStorage.getItem('bm_motto'); if (m) setMotto(m); } catch {}
    const t = setInterval(() => setNow(new Date()), 15000);
    return () => clearInterval(t);
  }, []);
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

  const circumference = 97.4;
  const ringOffset = (circumference - (progressPct / 100) * circumference).toFixed(1);
  const folders = data.folders?.length ? data.folders : ['Daily'];
  const selectedFolder = quickFolder && folders.includes(quickFolder) ? quickFolder : folders[0];

  const handleQuickAdd = e => {
    e.preventDefault();
    let u = quickUrl.trim();
    if (!u) return;
    if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = `https://${u}`;
    try {
      const parsed = new URL(u);
      const title = parsed.hostname.replace(/^www\./, '');
      update(s => ({
        folders: s.folders.includes(selectedFolder) ? s.folders : [...s.folders, selectedFolder],
        bookmarks: [{ url: u, title, folder: selectedFolder, savedAt: new Date().toISOString() }, ...s.bookmarks],
      }));
      setQuickUrl('');
      toast(`Saved ${title} to ${selectedFolder}`);
    } catch {
      toast('Enter a valid web address');
    }
  };

  const handleQuickTodo = e => {
    e.preventDefault();
    const text = quickTodo.trim();
    if (!text) return;
    update(s => ({ todos: [{ id: crypto.randomUUID(), text, done: false, at: new Date().toISOString() }, ...s.todos] }));
    setQuickTodo('');
  };

  return (
    <div className="home">
      <div className="hello">
        <div className="hello-text">
          <div className="when"><span>{now.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span> &middot; <b>{now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</b></div>
          <h1>{greet}</h1>
          <p className="motto-line">
            My focus is{' '}
            <span
              className="motto-word"
              contentEditable
              suppressContentEditableWarning
              spellCheck={false}
              title="Click to edit"
              onBlur={e => {
                const next = e.currentTarget.textContent.trim() || 'Optimistic';
                setMotto(next);
                try { localStorage.setItem('bm_motto', next); } catch {}
              }}
              onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }}
            >
              {motto}
            </span>{' '}
            <span aria-hidden="true" style={{ opacity: 0.55, fontSize: 12 }}>&#9998;</span>
          </p>
        </div>
        <div className="hello-stats">
          <div className="stat-pill"><span>{data.bookmarks.length} links</span></div>
          <div className="stat-pill"><span>{data.folders.length} folders</span></div>
          <div className="progress-mini">
            <div className="ring-wrap">
              <svg className="ring-svg" viewBox="0 0 36 36">
                <circle className="ring-bg" cx="18" cy="18" r="15.5" />
                <circle className="ring-fill" cx="18" cy="18" r="15.5" strokeDasharray="97.4" strokeDashoffset={ringOffset} />
              </svg>
              <span className="ring-text">{progressPct}%</span>
            </div>
            <div className="progress-meta">
              <strong>{todosDone} of {todosTotal} done</strong>
              <span>{todosTotal === 0 ? 'Add a task to climb' : todosDone === todosTotal ? 'Summit reached!' : `${todosTotal - todosDone} more to the top.`}</span>
            </div>
          </div>
        </div>
      </div>
      <div className="home-main">

        {/* Quick Add & Quick Checklist Row */}
        <div className="home-quick-grid">
          <form className="glass-card-panel" onSubmit={handleQuickAdd}>
            <div className="quick-head"><h2>Quick add link</h2></div>
            <div className="quick-stack">
              <input className="input" type="text" inputMode="url" placeholder="Paste web address (e.g. react.dev)" value={quickUrl} onChange={e => setQuickUrl(e.target.value)} />
              <div className="quick-row">
                <div className="folder-dd" ref={folderDropRef}>
                  <button
                    type="button"
                    className="input folder-dd-btn"
                    aria-haspopup="listbox"
                    aria-expanded={folderOpen}
                    onClick={() => setFolderOpen(o => !o)}
                  >
                    <span className="line" style={{ '--line': lineOf(selectedFolder) }} aria-hidden="true" />
                    <span className="folder-dd-label">{selectedFolder}</span>
                    <svg className={`folder-dd-chev${folderOpen ? ' open' : ''}`} width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6"/></svg>
                  </button>
                  {folderOpen && (
                    <ul className="folder-dd-menu" role="listbox" aria-label="Choose folder">
                      {folders.map(f => (
                        <li key={f}>
                          <button
                            type="button"
                            role="option"
                            aria-selected={f === selectedFolder}
                            onClick={() => { setQuickFolder(f); setFolderOpen(false); }}
                          >
                            <span className="line" style={{ '--line': lineOf(f) }} aria-hidden="true" />
                            <span>{f}</span>
                            {f === selectedFolder && <I n="check" />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <button className="btn primary" type="submit">Add link</button>
              </div>
            </div>
          </form>

          <div className="glass-card-panel">
            <div className="quick-head">
              <h2>Today&apos;s checklist</h2>
              <small>{todosDone} of {todosTotal} done</small>
            </div>
            <form className="quick-row" onSubmit={handleQuickTodo}>
              <input className="input" type="text" placeholder="Add a to-do..." value={quickTodo} onChange={e => setQuickTodo(e.target.value)} />
              <button className="btn primary" type="submit">Add</button>
            </form>
            {data.todos.length > 0 && (
              <ul className="quick-todos">
                {data.todos.slice(0, 4).map(t => (
                  <li key={t.id} className={t.done ? 'done' : ''}>
                    <label>
                      <input type="checkbox" checked={!!t.done} onChange={e => update(s => ({ todos: s.todos.map(x => (x.id === t.id ? { ...x, done: e.target.checked } : x)) }))} />
                      <span>{t.text}</span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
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
      </div>

      <aside className="home-side">
        {!!others.length && (
          <section className="section">
            <h2>World clocks</h2>
            <ul className="zones">
              {others.map(([z, info]) => (
                <li key={z.tz}>
                  <span className="z-name">{z.label} <small>{info.abbr}</small></span>
                  <span className="z-time">{info.time}</span>
                  <span className="z-meta">{info.day} · {info.offset}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <button className="btn small ghost" data-panel-btn aria-expanded={settings} onClick={() => setSettings(s => !s)}><I n="sliders" /><span>Customize Home</span></button>
      </aside>

      {settings && (
        <form className="panel wide" data-panel aria-labelledby="hs-h" onSubmit={e => { e.preventDefault(); setSettings(false); }}>
          <div className="col">
            <h2 id="hs-h" style={{ fontSize: 'var(--t4)' }}>Customize Home</h2>
            <label className="field"><span className="lbl">Your name <span className="opt">shown in the greeting</span></span>
              <input autoComplete="off" maxLength={40} placeholder="e.g. Lakshay" defaultValue={data.name}
                onBlur={e => e.target.value.trim() !== data.name && update(() => ({ name: e.target.value.trim() }))} />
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
