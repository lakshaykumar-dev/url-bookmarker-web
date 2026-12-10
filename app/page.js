'use client';
import { useEffect, useRef, useState } from 'react';
import { supabase, EMPTY, stampChanges, syncWith, mergeSync, fingerprint } from '../lib/sync';
import { Sprite, I } from '../lib/icons';
import { Favicon, host, safeHref } from './favicon';
import Home, { PhotoBg, useSlideshow } from './home';
import Notes from './notes';
import Login from './login';

const ALL = '\0all', HOME = '\0home', TODO = '\0todo', NOTES = '\0notes';
const folderOf = b => b.folder || 'Unsorted';
// "example.com/x" → "https://example.com/x"; null if it isn't a web address.
const webAddress = raw => {
  let u = raw.trim();
  if (!u) return null;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = `https://${u}`;
  try { const x = new URL(u); return /^https?:$/.test(x.protocol) && x.hostname.includes('.') ? u : null; } catch { return null; }
};
// A link whose title is only its address (saved before titles were read, or imported without one).
const needsTitle = b => /^https?:/i.test(b.url) && (!b.title?.trim() || [b.url, host(b.url), b.url.replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '')].includes(b.title.trim()));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

export default function Page() {
  const [session, setSession] = useState();
  const show = useSlideshow();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    // Offline support for the installed app. Not in development: it would serve stale builds while you edit.
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    return () => subscription.unsubscribe();
  }, []);
  return (
    <>
      <Sprite />
      <PhotoBg show={show} />
      {session === undefined ? null : session ? <App key={session.user.id} user={session.user} show={show} /> : <Login />}
    </>
  );
}

function App({ user, show }) {
  const [data, setData] = useState(EMPTY);
  const ref = useRef(EMPTY);
  const [status, setStatus] = useState({});
  const [syncing, setSyncing] = useState(false);
  const [loaded, setLoaded] = useState(false); // have data to show (cache or first sync)
  const [selected, setSelected] = useState(HOME);
  const [q, setQ] = useState('');
  const [panel, setPanel] = useState(null); // 'account' | 'add'
  const [adding, setAdding] = useState({ url: '', title: '', folder: '' });
  const [renaming, setRenaming] = useState(false);
  const [toastS, setToastS] = useState(null);
  const [uses, setUses] = useState({});
  const install = useInstall(); // url -> { n, last }: Frequently used, this device only
  const timer = useRef(), busy = useRef(false), toastTimer = useRef();
  const cacheKey = `bookmarks:${user.id}`;

  const toast = (text, action) => {
    setToastS({ text, action });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastS(null), action ? 6000 : 2200);
  };
  const put = next => {
    ref.current = next;
    setData(next);
    try { localStorage.setItem(cacheKey, JSON.stringify(next)); } catch {}
  };
  // ---------- Sync: same row and rules as the extension ----------
  const sync = async () => {
    if (busy.current) return schedule(1000);
    busy.current = true;
    setSyncing(true);
    try {
      const snap = ref.current;
      let merged = await syncWith(snap, user.id);
      if (ref.current !== snap) { merged = mergeSync(ref.current, merged); schedule(); } // edited while syncing
      if (fingerprint(merged) !== fingerprint(ref.current)) put(merged);
      setStatus({ at: Date.now() });
    } catch (e) {
      setStatus(s => ({ at: s.at, error: e.message === 'Failed to fetch' ? "Couldn't reach the server." : e.message || 'Sync failed' }));
    } finally { busy.current = false; setSyncing(false); setLoaded(true); }
  };
  const syncRef = useRef(sync);
  syncRef.current = sync;
  const schedule = (ms = 1500) => { clearTimeout(timer.current); timer.current = setTimeout(() => syncRef.current(), ms); };
  // Every change: stamp it like the extension does, show it, save it, sync soon.
  const update = fn => {
    const prev = ref.current;
    put(stampChanges(prev, { ...prev, ...fn(prev) }));
    schedule();
  };

  useEffect(() => {
    try { const c = JSON.parse(localStorage.getItem(cacheKey)); if (c) { put({ ...EMPTY, ...c }); setLoaded(true); } } catch {}
    try { setUses(JSON.parse(localStorage.getItem('linkUses') || '{}')); } catch {}
    syncRef.current();
    const every = setInterval(() => syncRef.current(), 60e3);
    const back = () => document.hidden || syncRef.current();
    document.addEventListener('visibilitychange', back);
    // Shared from another app (Android share menu) or opened as /?url=…: open Add link with it.
    const p = new URLSearchParams(location.search);
    const shared = p.get('url') || (p.get('text') || '').match(/https?:\/\/\S+/)?.[0];
    if (p.has('add') && !shared) { setPanel('add'); history.replaceState(null, '', '/'); }
    if (shared) {
      setAdding({ url: shared, title: p.get('title') || '', folder: ref.current.folders[0] || '', newFolder: !ref.current.folders.length });
      setPanel('add');
      history.replaceState(null, '', '/');
    }
    return () => { clearInterval(every); document.removeEventListener('visibilitychange', back); };
  }, []);

  // Clicking outside a panel, or Esc, closes it. '/' focuses search.
  useEffect(() => {
    const down = e => { if (!e.target.closest('[data-panel], [data-panel-btn]')) setPanel(null); };
    const key = e => {
      if (e.key === 'Escape') setPanel(null);
      const a = document.activeElement;
      if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && !a.isContentEditable) { e.preventDefault(); document.getElementById('q').focus(); }
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, []);

  const folders = [...new Set([...data.folders, ...data.bookmarks.map(folderOf)])];
  const view = [ALL, HOME, TODO, NOTES].includes(selected) || folders.includes(selected) ? selected : ALL;
  const homeMode = !q && view === HOME;
  useEffect(() => { document.body.classList.toggle('home-mode', homeMode); }, [homeMode]);
  const select = name => { setSelected(name); setQ(''); setRenaming(false); document.querySelector('main')?.scrollTo(0, 0); };
  const undo = before => ({ label: 'Undo', run: () => update(() => before) });

  // ---------- Frequently used ----------
  const saveUses = u => { setUses(u); localStorage.setItem('linkUses', JSON.stringify(u)); };
  const track = url => saveUses({ ...uses, [url]: { n: (uses[url]?.n || 0) + 1, last: Date.now() } });
  const known = new Map(data.bookmarks.map(b => [b.url, b]));
  const top = Object.entries(uses).filter(([u]) => known.has(u)).sort(([, a], [, b]) => b.n - a.n || b.last - a.last).slice(0, 8).map(([u]) => known.get(u));
  const forget = (url, name) => {
    const before = uses, u = { ...uses };
    delete u[url];
    saveUses(u);
    toast(`Removed “${name}” from Frequently used`, { label: 'Undo', run: () => saveUses(before) });
  };

  // ---------- Add a link ----------
  const openAdd = () => {
    setAdding({ url: '', title: '', folder: folders.includes(view) ? view : folders[0] || '', newFolder: !folders.length });
    setPanel(p => (p === 'add' ? null : 'add'));
  };
  // Page title and icon, read by our server (a browser can't read other sites' pages).
  // { title, icon } (either may be null), or undefined if it couldn't be asked (offline, signed out, server error).
  const fetchPage = async url => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      const r = await fetch(`/api/title?url=${encodeURIComponent(url)}`, { headers: { authorization: `Bearer ${session?.access_token}` } });
      if (r.status === 401 || r.status >= 500) return undefined;
      const j = await r.json();
      return { title: j.title || null, icon: j.icon || null };
    } catch { return undefined; }
  };
  // Links whose title is only their address, or that have no icon saved, get the page's title and icon:
  // once per session after the first sync, 4 at a time. Addresses already tried on this device are remembered,
  // so a page without either isn't asked again on every visit. The changes sync to the extension too.
  const fixRan = useRef(false);
  useEffect(() => {
    if (!status.at || fixRan.current) return;
    fixRan.current = true;
    let tried = {};
    try { tried = JSON.parse(localStorage.getItem('pageTried') || '{}'); } catch {}
    const wants = b => /^https?:/i.test(b.url) && (needsTitle(b) || !b.icon);
    const todo = [...new Set(ref.current.bookmarks.filter(b => wants(b) && !tried[b.url]).map(b => b.url))];
    if (!todo.length) return;
    (async () => {
      let fixed = 0;
      const worker = async () => {
        for (let url; (url = todo.shift()); ) {
          const page = await fetchPage(url);
          if (page === undefined) continue; // try again next visit
          tried[url] = 1;
          let changed = false;
          update(d => ({
            bookmarks: d.bookmarks.map(b => {
              if (b.url !== url) return b;
              const title = needsTitle(b) && page.title && page.title !== b.title ? page.title : b.title;
              const icon = !b.icon && page.icon ? page.icon : b.icon;
              if (title === b.title && icon === b.icon) return b;
              changed = true;
              return { ...b, title, ...(icon && { icon }) };
            }),
          }));
          if (changed) fixed++;
        }
      };
      await Promise.all([worker(), worker(), worker(), worker()]);
      try { localStorage.setItem('pageTried', JSON.stringify(tried)); } catch {}
      if (fixed) toast(`Updated titles and icons for ${plural(fixed, 'link')}`);
    })();
  }, [status.at]);
  // While you type or paste an address, fill Title from the page (unless you've typed a title yourself).
  useEffect(() => {
    const url = webAddress(adding.url);
    if (panel !== 'add' || !url || (adding.title && !adding.auto)) return;
    let stale = false;
    const t = setTimeout(async () => {
      setAdding(a => ({ ...a, looking: true }));
      const page = await fetchPage(url);
      if (stale) return;
      const title = page?.title;
      setAdding(a => (webAddress(a.url) !== url ? a
        : { ...a, looking: false, icon: page?.icon, iconFor: url, ...(title && (!a.title || a.auto) && { title, auto: true }) }));
    }, 450);
    return () => { stale = true; clearTimeout(t); };
  }, [adding.url, panel]);
  const addLink = e => {
    e.preventDefault();
    const url = webAddress(adding.url);
    if (!url) return toast('That doesn’t look like a web address');
    const folder = adding.folder.trim() || 'Unsorted';
    if (data.bookmarks.some(b => b.url === url && folderOf(b) === folder)) return toast(`Already saved in “${folder}”`);
    update(d => ({
      bookmarks: [{ url, title: adding.title.trim() || host(url), folder, ...(adding.icon && adding.iconFor === url && { icon: adding.icon }), savedAt: new Date().toISOString() }, ...d.bookmarks],
      folders: d.folders.includes(folder) ? d.folders : [...d.folders, folder],
    }));
    setPanel(null);
    toast(`Saved to “${folder}”`);
    // Saved before the page was read: put its title and icon on the saved link once they arrive.
    if (!adding.title.trim() || !adding.icon || adding.iconFor !== url) fetchPage(url).then(page => page && update(d => ({
      bookmarks: d.bookmarks.map(b => (b.url !== url || folderOf(b) !== folder ? b : {
        ...b,
        ...(b.title === host(url) && page.title && { title: page.title }),
        ...(!b.icon && page.icon && { icon: page.icon }),
      })),
    })));
  };

  // ---------- Folder rename / delete ----------
  const commitRename = name => {
    const old = view;
    setRenaming(false);
    name = name.trim();
    if (!name || name === old) return;
    const merge = folders.includes(name);
    if (merge && !confirm(`A folder named "${name}" already exists. Move all links from "${old}" into it?`)) return;
    const before = { bookmarks: data.bookmarks, folders: data.folders };
    const inTarget = new Set(data.bookmarks.filter(b => folderOf(b) === name).map(b => b.url));
    let nextFolders = data.folders.filter(f => f !== old);
    if (!merge) {
      nextFolders = [...data.folders];
      const at = nextFolders.indexOf(old);
      if (at >= 0) nextFolders[at] = name; else nextFolders.push(name);
    }
    update(() => ({
      bookmarks: data.bookmarks.filter(b => !(folderOf(b) === old && inTarget.has(b.url))).map(b => (folderOf(b) === old ? { ...b, folder: name } : b)),
      folders: nextFolders,
    }));
    setSelected(name);
    toast(merge ? `Moved links into “${name}”` : `Renamed to “${name}”`, undo(before));
  };
  const deleteFolder = () => {
    const name = view, count = data.bookmarks.filter(b => folderOf(b) === name).length;
    if (!confirm(count ? `Delete the folder "${name}" and its ${plural(count, 'link')}?` : `Delete the empty folder "${name}"?`)) return;
    const before = { bookmarks: data.bookmarks, folders: data.folders };
    select(ALL);
    update(d => ({ bookmarks: d.bookmarks.filter(b => folderOf(b) !== name), folders: d.folders.filter(f => f !== name) }));
    toast(`Deleted “${name}”`, undo(before));
  };
  // ---------- Reorder folders: drag in the sidebar, or Alt+Up / Alt+Down on a folder (as in the extension) ----------
  const moveFolder = (name, to) => {
    const list = folders.filter(f => f !== name);
    list.splice(Math.max(0, Math.min(to, list.length)), 0, name);
    if (list.join('\n') !== folders.join('\n')) update(() => ({ folders: list }));
  };
  const [drop, setDrop] = useState(null); // { f, after }: where the dragged folder would land
  const [dragged, setDragged] = useState(null);
  const folderProps = f => ({
    draggable: true,
    cls: [dragged === f ? 'dragging' : '', drop?.f === f ? (drop.after ? 'drop-after' : 'drop-before') : ''].join(' '),
    title: 'Drag to reorder, or Alt+Up / Alt+Down',
    onDragStart: e => { e.dataTransfer.setData('text/x-folder', f); e.dataTransfer.effectAllowed = 'move'; setDragged(f); },
    onDragEnd: () => { setDragged(null); setDrop(null); },
    onDragOver: e => {
      if (!e.dataTransfer.types.includes('text/x-folder')) return;
      e.preventDefault();
      const r = e.currentTarget.getBoundingClientRect();
      const row = getComputedStyle(e.currentTarget.parentElement).display === 'flex'; // phone: folders are a horizontal strip
      const after = row ? e.clientX > r.left + r.width / 2 : e.clientY > r.top + r.height / 2;
      if (drop?.f !== f || drop.after !== after) setDrop({ f, after });
    },
    onDragLeave: e => { if (!e.currentTarget.contains(e.relatedTarget)) setDrop(d => (d?.f === f ? null : d)); },
    onDrop: e => {
      e.preventDefault();
      const from = e.dataTransfer.getData('text/x-folder'), after = drop?.after;
      setDragged(null); setDrop(null);
      if (from && from !== f) moveFolder(from, folders.filter(x => x !== from).indexOf(f) + (after ? 1 : 0));
    },
    onKeyDown: e => {
      if (!e.altKey || (e.key !== 'ArrowUp' && e.key !== 'ArrowDown')) return;
      e.preventDefault();
      moveFolder(f, folders.indexOf(f) + (e.key === 'ArrowUp' ? -1 : 1));
    },
  });

  // ---------- Import / export (same file as the extension's) ----------
  const exportJson = () => {
    const { folders: f, bookmarks, todos, notes, name, zones } = ref.current;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ folders: f, bookmarks, todos, notes, home: { name, ...(zones && { zones }) } }, null, 2)], { type: 'application/json' }));
    a.download = 'bookmarks.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const importJson = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const d = JSON.parse(await file.text());
      const incoming = Array.isArray(d) ? d : d?.bookmarks || [];
      let added = 0;
      update(s => {
        const seen = new Set(s.bookmarks.map(b => `${folderOf(b)}\n${b.url}`));
        const fs = [...s.folders];
        for (const f of [...(d?.folders || []), ...incoming.map(folderOf)]) if (typeof f === 'string' && !fs.includes(f)) fs.push(f);
        const fresh = incoming.filter(b => b?.url && !seen.has(`${folderOf(b)}\n${b.url}`) && seen.add(`${folderOf(b)}\n${b.url}`))
          .map(b => ({ url: b.url, title: b.title || b.url, folder: folderOf(b), icon: b.icon, savedAt: b.savedAt || new Date().toISOString() }));
        added += fresh.length;
        const extra = {};
        for (const k of ['todos', 'notes']) {
          if (!Array.isArray(d?.[k])) continue;
          const ids = new Set(s[k].map(x => x.id));
          const more = d[k].filter(x => x?.id && !ids.has(x.id) && ids.add(x.id));
          if (more.length) { extra[k] = [...more, ...s[k]]; added += more.length; }
        }
        return { bookmarks: [...s.bookmarks, ...fresh], folders: fs, ...extra };
      });
      toast(`Imported ${plural(added, 'new item')}. Nothing you already had was changed.`);
    } catch (err) { toast(`Couldn't import that file: ${err.message}`); }
  };

  // ---------- Bookmark rows ----------
  let rows = data.bookmarks.map((b, i) => [b, i]);
  const query = q.trim().toLowerCase();
  if (query) {
    const words = query.split(/\s+/);
    rows = rows.filter(([b]) => words.every(w => `${b.title} ${b.url} ${folderOf(b)}`.toLowerCase().includes(w)));
  } else if (view !== ALL) rows = rows.filter(([b]) => folderOf(b) === view);
  const showFolder = !!query || view === ALL;

  const navButton = (name, label, count, icon, { cls = '', ...extra } = {}) => (
    <button key={name} className={`${view === name && !q ? 'active' : ''} ${cls}`.trim()} onClick={() => select(name)} {...extra}>
      <I n={icon} /><span className="name" title={label}>{label}</span><span className="count">{count ?? ''}</span>
    </button>
  );
  const err = status.error, time = status.at && new Date(status.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

  return (
    <>
      <header>
        <div className="brand"><img src="/icon.png" alt="" /><span>Bookmarks<small>Developed by Lakshay</small></span></div>
        <label className="search">
          <I n="search" />
          <input id="q" type="search" placeholder="Search bookmarks" title="Search by title, address or folder" aria-label="Search bookmarks" autoComplete="off"
            value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Escape' && setQ('')} />
          <kbd>/</kbd>
        </label>
        <div className="actions">
          <button className="btn primary-btn" data-panel-btn title="Add a link" aria-label="Add link" onClick={openAdd}><I n="plus" /><span>Add link</span></button>
          {install.prompt && <button className="btn" title="Install Bookmarks as an app" aria-label="Install app" onClick={install.run}><I n="download" /><span>Install app</span></button>}
          <button className={`btn${err ? ' err' : ' on'}${syncing ? ' syncing' : ''}`} data-panel-btn title={syncing ? 'Syncing…' : err ? `Sync problem: ${err}` : time ? `Synced at ${time}` : 'Syncing…'} aria-label="Sync"
            onClick={() => setPanel(p => (p === 'account' ? null : 'account'))}><I n="sync" /><span>Sync</span></button>
          <label className="btn" title="Import JSON" aria-label="Import"><I n="upload" /><span>Import</span>
            <input type="file" accept=".json,application/json" hidden onChange={importJson} /></label>
          <button className="btn" title="Export JSON" aria-label="Export" onClick={exportJson}><I n="download" /><span>Export</span></button>
        </div>
      </header>

      {panel === 'account' && (
        <div className="home-settings sync-panel" data-panel>
          <strong>Your account</strong>
          <p className="hint">Signed in as {user.email}. Your links, folders, to-dos and notes sync with the extension and every device you sign in on.</p>
          <p className="hint">{err ? '' : time ? `Last synced at ${time}.` : 'Syncing…'}</p>
          <p className="note">{err || ''}</p>
          {install.ios && <p className="hint">Use it like an app: tap <strong>Share</strong> in Safari, then <strong>Add to Home Screen</strong>.</p>}
          <div className="sync-buttons">
            <button className="btn small" type="button" onClick={async () => { localStorage.removeItem(cacheKey); await supabase.auth.signOut(); }}>Sign out</button>
            <button className="btn small primary-btn" type="button" onClick={() => sync()}>Sync now</button>
          </div>
        </div>
      )}
      {panel === 'add' && (
        <form className="home-settings sync-panel add-panel" data-panel onSubmit={addLink}>
          <div className="add-head">
            <strong>Add a link</strong>
            <button className="icon-btn" type="button" aria-label="Close" onClick={() => setPanel(null)}><I n="x" /></button>
          </div>
          <label className="field">
            <span className="lbl">Address</span>
            <span className="input-wrap">
              {webAddress(adding.url) ? <Favicon key={host(webAddress(adding.url))} url={webAddress(adding.url)} /> : <I n="link" />}
              <input autoFocus required inputMode="url" autoComplete="off" spellCheck="false" placeholder="Paste or type a web address" value={adding.url}
                onChange={e => setAdding(a => ({ ...a, url: e.target.value }))} />
            </span>
          </label>
          <label className="field">
            <span className="lbl">Title <span className="opt">{adding.looking ? 'reading the page…' : adding.auto ? 'from the page' : 'optional'}</span></span>
            <span className={`input-wrap${adding.looking ? ' loading' : ''}`}>
              <I n={adding.looking ? 'sync' : 'pencil'} />
              <input autoComplete="off" maxLength={300} value={adding.title} placeholder="Filled in from the page"
                onChange={e => setAdding(a => ({ ...a, title: e.target.value, auto: false }))} />
            </span>
          </label>
          <div className="field">
            <span className="lbl">Folder</span>
            <div className="folder-pick" role="radiogroup" aria-label="Folder">
              {folders.map(f => {
                const on = !adding.newFolder && adding.folder === f;
                return (
                  <button key={f} type="button" role="radio" aria-checked={on} className={on ? 'on' : ''}
                    onClick={() => setAdding(a => ({ ...a, folder: f, newFolder: false }))}>
                    <I n={on ? 'check' : 'folder'} /><span>{f}</span>
                  </button>
                );
              })}
              <button type="button" role="radio" aria-checked={!!adding.newFolder} className={`new${adding.newFolder ? ' on' : ''}`}
                onClick={() => setAdding(a => ({ ...a, newFolder: true, folder: '' }))}><I n="plus" /><span>New folder</span></button>
            </div>
            {adding.newFolder && (
              <span className="input-wrap">
                <I n="folder" />
                <input autoFocus required autoComplete="off" maxLength={60} placeholder="Name the new folder" value={adding.folder}
                  onChange={e => setAdding(a => ({ ...a, folder: e.target.value }))} />
              </span>
            )}
          </div>
          <div className="sync-buttons">
            <button className="btn small" type="button" onClick={() => setPanel(null)}>Cancel</button>
            <button className="btn small primary-btn" type="submit" disabled={!webAddress(adding.url) || !adding.folder.trim()}>Save link</button>
          </div>
        </form>
      )}

      <div className="layout">
        <nav aria-label="Folders">
          {navButton(HOME, 'Home', null, 'home')}
          {navButton(TODO, 'To-do', data.todos.filter(t => !t.done).length || null, 'todo')}
          {navButton(NOTES, 'Notes', data.notes.length || null, 'note')}
          {navButton(ALL, 'All bookmarks', data.bookmarks.length, 'all')}
          <div className="label" title="Drag a folder to reorder, or Alt+Up / Alt+Down">Folders</div>
          {folders.map(f => navButton(f, f, data.bookmarks.filter(x => folderOf(x) === f).length, 'folder', folderProps(f)))}
        </nav>
        <main>
          {homeMode ? <Home data={data} update={update} show={show} top={top} track={track} forget={forget} toast={toast} />
            : !q && view === TODO ? <Todo data={data} update={update} toast={toast} />
            : !q && view === NOTES ? <Notes data={data} update={update} toast={toast} />
            : (
              <div className="wrap">
                <div className="heading">
                  {renaming
                    ? <input className="rename-input" aria-label="Folder name" autoComplete="off" autoFocus defaultValue={view}
                        onFocus={e => e.target.select()} onBlur={e => commitRename(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') setRenaming(false); }} />
                    : <h2>{query ? `Results for “${q.trim()}”` : view === ALL ? 'All bookmarks' : view}</h2>}
                  <span className="pill">{plural(rows.length, 'link')}</span>
                  {!renaming && !query && view !== ALL && (
                    <div className="folder-actions">
                      <button className="btn small" title="Rename folder" onClick={() => setRenaming(true)}><I n="pencil" /><span>Rename</span></button>
                      <button className="btn small danger" title="Delete folder" onClick={deleteFolder}><I n="trash" /><span>Delete folder</span></button>
                    </div>
                  )}
                </div>
                {!rows.length && !loaded && !query ? (
                  <ul className="skeleton" aria-label="Loading your bookmarks">{[0, 1, 2, 3, 4, 5].map(k => <li key={k} />)}</ul>
                ) : rows.length ? (
                  <ul>{rows.map(([b, i]) => <Row key={`${folderOf(b)}\n${b.url}`} b={b} i={i} showFolder={showFolder} data={data} update={update} toast={toast} select={select} track={track} />)}</ul>
                ) : (
                  <div className="empty">
                    <div className="circle"><I n={query ? 'search' : data.bookmarks.length ? 'folder' : 'bookmark'} /></div>
                    <strong>{query ? 'No matches' : data.bookmarks.length ? 'This folder is empty' : 'No bookmarks yet'}</strong>
                    <span>{query ? 'Try a different word, or part of the URL.' : 'Click Add link to save one here.'}</span>
                  </div>
                )}
              </div>
            )}
        </main>
      </div>
      <div id="toast" role="status" className={toastS ? 'show' : ''}>
        {toastS && <span>{toastS.text}</span>}
        {toastS?.action && <button onClick={() => { setToastS(null); toastS.action.run(); }}>{toastS.action.label}</button>}
      </div>
    </>
  );
}

function Row({ b, i, showFolder, data, update, toast, select, track }) {
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false); // phones: copy / edit / delete behind "⋯"
  const li = useRef();
  useEffect(() => {
    if (!open) return;
    const away = e => !li.current?.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const before = () => ({ bookmarks: data.bookmarks, folders: data.folders });
  const saveTitle = title => {
    setEditing(false);
    title = title.trim();
    if (!title || title === b.title) return;
    const was = before();
    update(d => ({ bookmarks: d.bookmarks.map((x, j) => (j === i ? { ...b, title } : x)) }));
    toast('Title saved', { label: 'Undo', run: () => update(() => was) });
  };
  // No "are you sure?": the toast's Undo puts it back.
  const del = () => {
    const was = before();
    update(d => ({ bookmarks: d.bookmarks.filter((_, j) => j !== i) }));
    toast('Bookmark deleted', { label: 'Undo', run: () => update(() => was) });
  };
  const copy = async () => {
    await navigator.clipboard.writeText(b.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };
  return (
    <li ref={li} className={editing ? 'editing' : open ? 'open' : ''}>
      <span className="fav"><Favicon url={b.url} icon={b.icon} /></span>
      <div className="info">
        {editing
          ? <input className="title-input" aria-label="Title" autoFocus defaultValue={b.title || ''} placeholder={b.url} maxLength={300}
              onFocus={e => e.target.select()} onBlur={e => saveTitle(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') setEditing(false); }} />
          : <a href={safeHref(b.url)} target="_blank" rel="noopener" title={b.url} onClick={() => track(b.url)} onAuxClick={e => e.button === 1 && track(b.url)}>{b.title || b.url}</a>}
        <div className="meta">{host(b.url)}</div>
      </div>
      {showFolder && <button className="chip" title={`Open ${folderOf(b)}`} onClick={() => select(folderOf(b))}><I n="folder" /><span>{folderOf(b)}</span></button>}
      <div className="row-actions">
        <button className={`icon-btn${copied ? ' done' : ''}`} title="Copy link" aria-label="Copy link" onClick={copy}><I n={copied ? 'check' : 'copy'} /></button>
        <button className="icon-btn" title="Edit title" aria-label="Edit title" onClick={() => { setOpen(false); setEditing(true); }}><I n="pencil" /></button>
        <button className="icon-btn danger" title="Delete" aria-label="Delete" onClick={del}><I n="trash" /></button>
      </div>
      {!editing && <button className="icon-btn more" aria-label="Actions" aria-expanded={open} onClick={() => setOpen(o => !o)}><I n="more" /></button>}
    </li>
  );
}

function Todo({ data, update, toast }) {
  const [text, setText] = useState('');
  const todos = [...data.todos].sort((a, b) => a.done - b.done);
  const open = todos.filter(t => !t.done).length;
  const save = todos => update(() => ({ todos }));
  return (
    <section className="wrap todo">
      <div className="heading">
        <h2>To-do</h2>
        <span className="pill">{open} open</span>
        {open !== todos.length && (
          <div className="folder-actions">
            <button className="btn small" title="Remove finished tasks" onClick={() => {
              const before = data.todos;
              save(data.todos.filter(t => !t.done));
              toast('Finished tasks cleared', { label: 'Undo', run: () => save(before) });
            }}><I n="trash" /><span>Clear done</span></button>
          </div>
        )}
      </div>
      <form className="todo-add" onSubmit={e => {
        e.preventDefault();
        if (!text.trim()) return;
        save([{ id: crypto.randomUUID(), text: text.trim(), done: false, at: new Date().toISOString() }, ...data.todos]);
        setText('');
      }}>
        <I n="plus" />
        <input placeholder="Add a task and press Enter" aria-label="New task" autoComplete="off" maxLength={300} value={text} onChange={e => setText(e.target.value)} />
      </form>
      {todos.length ? (
        <ul className="todo-list">
          {todos.map(t => (
            <li key={t.id} className={t.done ? 'done' : ''}>
              <input type="checkbox" checked={!!t.done} title={t.done ? 'Mark as not done' : 'Mark as done'}
                onChange={e => save(data.todos.map(x => (x.id === t.id ? { ...x, done: e.target.checked } : x)))} />
              <span className="todo-text">{t.text}</span>
              <button className="icon-btn danger" title="Delete task" aria-label="Delete task" onClick={() => save(data.todos.filter(x => x.id !== t.id))}><I n="trash" /></button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <div className="circle"><I n="todo" /></div>
          <strong>Nothing to do</strong>
          <span>Tasks you add here sync to the extension and your other devices too.</span>
        </div>
      )}
    </section>
  );
}

// "Install app": Chrome, Edge and Android offer an install prompt we can trigger from a button.
// iPhone Safari has none, so the account panel tells you how instead. Nothing shows once it's installed.
function useInstall() {
  const [prompt, setPrompt] = useState(null);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    const installed = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    setIos(!installed && /iphone|ipad|ipod/i.test(navigator.userAgent));
    const offer = e => { e.preventDefault(); setPrompt(e); };
    const done = () => setPrompt(null);
    addEventListener('beforeinstallprompt', offer);
    addEventListener('appinstalled', done);
    return () => { removeEventListener('beforeinstallprompt', offer); removeEventListener('appinstalled', done); };
  }, []);
  return { prompt, ios, run: async () => { prompt.prompt(); await prompt.userChoice.catch(() => {}); setPrompt(null); } };
}
