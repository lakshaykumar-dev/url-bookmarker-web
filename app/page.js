'use client';
import { useEffect, useRef, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Sunrise, Sun, Sunset, Moon, ClipboardPaste, X } from 'lucide-react';
import { supabase, EMPTY, stampChanges, syncWith, mergeSync, fingerprint } from '../lib/sync';
import { Sprite, I } from '../lib/icons';
import { Favicon, host, safeHref } from './favicon';
import Home from './home';
import Notes from './notes';
import Login from './login';
import Scenery, { resolveTheme, resolveSeason, HikerFigure } from './scenery';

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

// Each folder's line colour, from its name, so it's the same on every device and in every order.
// ponytail: 12 colours by name hash; two folders can share one, the name still tells them apart.
const LINES = ['#d6452b', '#e07b00', '#b98900', '#2f9e44', '#0f8b8d', '#1c7ed6', '#4c51bf', '#a61e4d', '#d6336c', '#5c940d', '#8d5a3b', '#495057'];
export const lineOf = name => LINES[[...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % LINES.length];
const Line = ({ f, lg }) => <span className={`line${lg ? ' lg' : ''}`} style={{ '--line': lineOf(f) }} aria-hidden="true" />;

export default function Page() {
  const [session, setSession] = useState();
  const [theme, setTheme] = useState('auto');
  const [season, setSeason] = useState('auto');
  const [avatar, setAvatar] = useState('male');

  useEffect(() => {
    try {
      const saved = localStorage.getItem('bm_theme');
      if (saved) setTheme(saved);
      const savedSeason = localStorage.getItem('bm_season');
      if (savedSeason) setSeason(savedSeason);
      const savedAvatar = localStorage.getItem('bm_avatar');
      if (savedAvatar) setAvatar(savedAvatar);
    } catch {}
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    // Offline support for the installed app. Not in development: it would serve stale builds while you edit.
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const resolved = resolveTheme(theme);
    document.body.setAttribute('data-theme', resolved === 'night' ? 'night' : 'light');
    try { localStorage.setItem('bm_theme', theme); } catch {}
  }, [theme]);

  useEffect(() => {
    try { localStorage.setItem('bm_season', season); } catch {}
  }, [season]);

  useEffect(() => {
    try { localStorage.setItem('bm_avatar', avatar); } catch {}
  }, [avatar]);

  return (
    <>
      <Sprite />
      {session === undefined ? (
        <Scenery theme={theme} season={season} avatar={avatar} progressPct={0} />
      ) : session ? (
        <App key={session.user.id} user={session.user} theme={theme} setTheme={setTheme} season={season} setSeason={setSeason} avatar={avatar} setAvatar={setAvatar} />
      ) : (
        <>
          <Scenery theme={theme} season={season} avatar={avatar} progressPct={0} />
          <Login />
        </>
      )}
    </>
  );
}

function App({ user, theme, setTheme, season, setSeason, avatar, setAvatar }) {
  const [data, setData] = useState(EMPTY);
  const ref = useRef(EMPTY);
  const [status, setStatus] = useState({});
  const [syncing, setSyncing] = useState(false);
  const [loaded, setLoaded] = useState(false); // have data to show (cache or first sync)
  const [selected, setSelected] = useState(HOME);
  const [q, setQ] = useState('');
  const [panel, setPanel] = useState(null); // 'account' | 'add' | 'edit'
  const [adding, setAdding] = useState({ url: '', title: '', folder: '' });
  const [renaming, setRenaming] = useState(false);
  const [toastS, setToastS] = useState(null);
  const [uses, setUses] = useState({}); // url -> { n, last }: Frequently used, this device only
  const install = useInstall();
  const timer = useRef(), busy = useRef(false), toastTimer = useRef(), opener = useRef(), fileRef = useRef();
  const cacheKey = `bookmarks:${user.id}`;

  // Toasts with an Undo stay 10 s, and don't time out while the pointer or focus is on them.
  const toast = (text, action) => {
    setToastS({ text, action });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastS(null), action ? 10000 : 3000);
  };
  const holdToast = on => {
    clearTimeout(toastTimer.current);
    if (!on) toastTimer.current = setTimeout(() => setToastS(null), 3000);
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
      setStatus(s => ({ at: s.at, error: e.message === 'Failed to fetch' ? "Couldn't reach the server. Your changes are kept on this device." : e.message || 'Sync failed' }));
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

  const openPanel = (name, e) => {
    if (e?.currentTarget) opener.current = e.currentTarget;
    setPanel(p => (p === name ? null : name));
  };
  const closePanel = () => { setPanel(null); opener.current?.focus?.(); };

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

  // Clicking outside a panel, or Esc, closes it (focus goes back to the button that opened it). '/' focuses search.
  // Radix Dialog manages outside-click and Escape for 'add'/'edit', so skip the global listener for those.
  useEffect(() => {
    const isDialog = panel === 'add' || panel === 'edit' || panel === 'hiker';
    const down = e => { if (!isDialog && !e.target.closest('[data-panel], [data-panel-btn]')) setPanel(null); };
    const key = e => {
      if (!isDialog && e.key === 'Escape' && panel) closePanel();
      const a = document.activeElement;
      if (e.key === '/' && !/^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName) && !a.isContentEditable) { e.preventDefault(); document.getElementById('q').focus(); }
    };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [panel]);

  const folders = [...new Set([...data.folders, ...data.bookmarks.map(folderOf)])];
  const view = [ALL, HOME, TODO, NOTES].includes(selected) || folders.includes(selected) ? selected : ALL;
  const homeMode = !q && view === HOME;
  const select = name => { setSelected(name); setQ(''); setRenaming(false); scrollTo(0, 0); };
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

  // ---------- Add or edit a link ----------
  const openAdd = e => {
    setAdding({ url: '', title: '', folder: folders.includes(view) ? view : folders[0] || '', newFolder: !folders.length });
    openPanel('add', e);
  };
  const openEdit = (i, e) => {
    const b = data.bookmarks[i];
    setAdding({ url: b.url, title: b.title || '', folder: folderOf(b), index: i, icon: b.icon, iconFor: b.url });
    opener.current = e?.currentTarget;
    setPanel('edit');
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
  const saveLink = e => {
    e.preventDefault();
    const url = webAddress(adding.url);
    if (!url) return setAdding(a => ({ ...a, error: 'Enter a web address, like example.com' }));
    const folder = adding.folder.trim() || 'Unsorted';
    const editing = panel === 'edit', i = adding.index;
    if (data.bookmarks.some((b, j) => b.url === url && folderOf(b) === folder && !(editing && j === i))) return setAdding(a => ({ ...a, error: `Already saved in “${folder}”` }));
    const before = { bookmarks: data.bookmarks, folders: data.folders };
    const icon = adding.icon && adding.iconFor === url ? adding.icon : undefined;
    const link = { url, title: adding.title.trim() || host(url), folder, ...(icon && { icon }) };
    update(d => ({
      bookmarks: editing ? d.bookmarks.map((b, j) => (j === i ? { ...b, ...link, ...(!icon && b.url !== url && { icon: undefined }) } : b))
        : [{ ...link, savedAt: new Date().toISOString() }, ...d.bookmarks],
      folders: d.folders.includes(folder) ? d.folders : [...d.folders, folder],
    }));
    closePanel();
    toast(editing ? (folder !== folderOf(data.bookmarks[i]) ? `Moved to “${folder}”` : 'Link saved') : `Saved to “${folder}”`, editing ? undo(before) : undefined);
    // Saved before the page was read: put its title and icon on the saved link once they arrive.
    if (!editing && (!adding.title.trim() || !icon)) fetchPage(url).then(page => page && update(d => ({
      bookmarks: d.bookmarks.map(b => (b.url !== url || folderOf(b) !== folder ? b : {
        ...b,
        ...(b.title === host(url) && page.title && { title: page.title }),
        ...(!b.icon && page.icon && { icon: page.icon }),
      })),
    })));
  };

  // ---------- Folder rename / delete (Undo instead of "are you sure?") ----------
  const commitRename = name => {
    const old = view;
    setRenaming(false);
    name = name.trim();
    if (!name || name === old) return;
    const merge = folders.includes(name);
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
    toast(merge ? `Moved the links into “${name}”` : `Renamed to “${name}”`, undo(before));
  };
  const deleteFolder = () => {
    const name = view, count = data.bookmarks.filter(b => folderOf(b) === name).length;
    const before = { bookmarks: data.bookmarks, folders: data.folders };
    select(ALL);
    update(d => ({ bookmarks: d.bookmarks.filter(b => folderOf(b) !== name), folders: d.folders.filter(f => f !== name) }));
    toast(count ? `Deleted “${name}” and its ${plural(count, 'link')}` : `Deleted “${name}”`, undo(before));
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
    title: `${f}: drag to reorder, or Alt+Up / Alt+Down`,
    onDragStart: e => { e.dataTransfer.setData('text/x-folder', f); e.dataTransfer.effectAllowed = 'move'; setDragged(f); },
    onDragEnd: () => { setDragged(null); setDrop(null); },
    onDragOver: e => {
      if (!e.dataTransfer.types.includes('text/x-folder')) return;
      e.preventDefault();
      const r = e.currentTarget.getBoundingClientRect(), after = e.clientY > r.top + r.height / 2;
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
    setPanel(null);
  };
  const importJson = async e => {
    const file = e.target.files[0];
    e.target.value = '';
    setPanel(null);
    if (!file) return;
    let d;
    try { d = JSON.parse(await file.text()); } catch { return toast('That file isn’t a Bookmarks export. Choose the .json file from Export.'); }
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
  };

  // ---------- Bookmark rows ----------
  let rows = data.bookmarks.map((b, i) => [b, i]);
  const query = q.trim().toLowerCase();
  if (query) {
    const words = query.split(/\s+/);
    rows = rows.filter(([b]) => words.every(w => `${b.title} ${b.url} ${folderOf(b)}`.toLowerCase().includes(w)));
  } else if (view !== ALL) rows = rows.filter(([b]) => folderOf(b) === view);
  const showFolder = !!query || view === ALL;
  const row = ([b, i], showF = showFolder) => (
    <Row key={`${folderOf(b)}\n${b.url}`} b={b} i={i} showFolder={showF} data={data} update={update} toast={toast} select={select} track={track} edit={openEdit} />
  );

  const cur = v => (view === v && !q ? 'page' : undefined);
  const navItem = (name, label, count, icon, { cls = '', ...extra } = {}) => (
    <button key={name} className={`nav-item ${cls}`.trim()} aria-current={cur(name)} onClick={() => select(name)} {...extra}>
      {icon ? <I n={icon} /> : <Line f={name} />}<span className="name">{label}</span><span className="count">{count ?? ''}</span>
    </button>
  );
  const err = status.error, time = status.at && new Date(status.at).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  const syncText = syncing ? 'Syncing…' : err ? 'Not synced' : time ? `Synced ${time}` : 'Syncing…';
  const linkView = !homeMode && !(!q && (view === TODO || view === NOTES));
  const todosTotal = data.todos.length;
  const todosDone = data.todos.filter(t => t.done).length;
  const progressPct = todosTotal ? Math.round((todosDone / todosTotal) * 100) : 0;

  return (
    <>
      <Scenery theme={theme} season={season} avatar={avatar} progressPct={progressPct} />
      {panel === 'hiker' && (
        <Dialog.Root open onOpenChange={open => { if (!open) closePanel(); }}>
          <Dialog.Portal>
            <Dialog.Overlay className="dialog-overlay" />
            <Dialog.Content className="dialog-content" aria-describedby="hiker-desc">
              <div className="dialog-form">
                <div className="dialog-head">
                  <div>
                    <Dialog.Title className="dialog-title">Choose your hiker</Dialog.Title>
                    <Dialog.Description id="hiker-desc" className="dialog-desc">Switch characters or outfits anytime.</Dialog.Description>
                  </div>
                  <Dialog.Close asChild>
                    <button className="icon-btn" type="button" aria-label="Close"><X size={18} /></button>
                  </Dialog.Close>
                </div>
                <div className="hiker-grid">
                  {[['female', 'Female'], ['male', 'Male']].map(([id, label]) => (
                    <button key={id} type="button" className={`hiker-card${avatar === id ? ' active' : ''}`} onClick={() => setAvatar(id)}>
                      <div className="hiker-art">
                        <svg viewBox="-45 -95 90 110">
                          <HikerFigure avatar={id} season={resolveSeason(season)} />
                        </svg>
                      </div>
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
                <div className="panel-buttons">
                  <Dialog.Close asChild>
                    <button className="btn primary" type="button">Done</button>
                  </Dialog.Close>
                </div>
              </div>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}
      {panel === 'account' && (
        <div className="panel" data-panel role="dialog" aria-labelledby="acct-h">
          <div className="panel-head"><h2 id="acct-h">Your account</h2><button className="icon-btn" aria-label="Close" onClick={closePanel}><I n="x" /></button></div>
          <p>Signed in as <b>{user.email}</b>. Links, folders, to-dos and notes sync with the URL Bookmarker extension and every device you sign in on.</p>
          <div className="status-line" role="status">
            <span className={`sync-dot${syncing ? ' busy' : err ? ' err' : ''}`} aria-hidden="true" />
            <span>{err ? 'Not synced' : syncText}</span>
            <button className={`btn small${syncing ? ' busy' : ''}`} style={{ marginLeft: 'auto' }} onClick={() => sync()} disabled={syncing}><I n="sync" /><span>Sync now</span></button>
          </div>
          {err && <p className="note" role="alert">{err}</p>}
          {install.ios && <p>Use it like an app: tap <b>Share</b> in Safari, then <b>Add to Home Screen</b>.</p>}
          <div className="panel-list">
            {install.prompt && <button onClick={install.run}><I n="app" />Install as an app</button>}
            <button onClick={() => fileRef.current.click()}><I n="upload" />Import from a .json file</button>
            <button onClick={exportJson}><I n="download" />Export everything as .json</button>
            <span className="sep" />
            <button onClick={async () => { localStorage.removeItem(cacheKey); await supabase.auth.signOut(); }}><I n="logout" />Sign out</button>
          </div>
        </div>
      )}
      <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={importJson} />
      {(panel === 'add' || panel === 'edit') && (
        <Dialog.Root open onOpenChange={open => { if (!open) closePanel(); }}>
          <Dialog.Portal>
            <Dialog.Overlay className="dialog-overlay" />
            <Dialog.Content className="dialog-content" aria-describedby="add-desc">
              <form onSubmit={saveLink} noValidate className="dialog-form">
                <div className="dialog-head">
                  <div>
                    <Dialog.Title className="dialog-title">{panel === 'edit' ? 'Edit link' : 'Add a link'}</Dialog.Title>
                    <Dialog.Description id="add-desc" className="dialog-desc">
                      {panel === 'edit' ? 'Update the web address, title, or folder.' : 'Paste any URL and we will read its title and icon automatically.'}
                    </Dialog.Description>
                  </div>
                  <Dialog.Close asChild>
                    <button className="icon-btn" type="button" aria-label="Close"><X size={18} /></button>
                  </Dialog.Close>
                </div>

                {webAddress(adding.url) && (
                  <div className="link-preview-card">
                    <span className="fav">
                      <Favicon key={host(webAddress(adding.url))} url={webAddress(adding.url)} icon={adding.iconFor === webAddress(adding.url) ? adding.icon : undefined} />
                    </span>
                    <div className="info">
                      <div className="preview-title">{adding.looking ? 'Reading page title…' : adding.title || host(webAddress(adding.url))}</div>
                      <div className="meta">{host(webAddress(adding.url))}</div>
                    </div>
                  </div>
                )}

                <label className="field">
                  <span className="lbl">Web address</span>
                  <span className="input-wrap pw">
                    {webAddress(adding.url) ? <Favicon key={`in-${host(webAddress(adding.url))}`} url={webAddress(adding.url)} icon={adding.iconFor === webAddress(adding.url) ? adding.icon : undefined} /> : <I n="link" />}
                    <input
                      autoFocus={panel === 'add'} required inputMode="url" autoComplete="off" spellCheck="false"
                      placeholder="https://example.com" value={adding.url}
                      aria-invalid={!!adding.error} aria-describedby={adding.error ? 'add-err' : undefined}
                      onChange={e => setAdding(a => ({ ...a, url: e.target.value, error: '' }))}
                    />
                    {panel === 'add' && !adding.url && (
                      <button
                        type="button"
                        className="pw-eye"
                        title="Paste from clipboard"
                        aria-label="Paste from clipboard"
                        onClick={async () => {
                          try {
                            const txt = (await navigator.clipboard.readText()).trim();
                            if (txt) setAdding(a => ({ ...a, url: txt, error: '' }));
                          } catch { toast('Clipboard access was blocked by the browser.'); }
                        }}
                      >
                        <ClipboardPaste size={15} />
                      </button>
                    )}
                  </span>
                </label>

                <label className="field">
                  <span className="lbl">Title <span className="opt" aria-live="polite">{adding.looking ? 'reading the page…' : adding.auto ? 'from the page' : 'optional'}</span></span>
                  <span className={`input-wrap${adding.looking ? ' loading' : ''}`}>
                    <I n={adding.looking ? 'sync' : 'pencil'} />
                    <input
                      autoFocus={panel === 'edit'} autoComplete="off" maxLength={300}
                      value={adding.title} placeholder="Filled in automatically from the page"
                      onChange={e => setAdding(a => ({ ...a, title: e.target.value, auto: false }))}
                    />
                  </span>
                </label>

                <FolderPick folders={folders} adding={adding} setAdding={setAdding} />
                {adding.error && <p className="field-error" id="add-err" role="alert">{adding.error}</p>}

                <div className="panel-buttons">
                  <Dialog.Close asChild>
                    <button className="btn" type="button">Cancel</button>
                  </Dialog.Close>
                  <button className="btn primary" type="submit" disabled={!webAddress(adding.url) || !adding.folder.trim()}>
                    {panel === 'edit' ? 'Save changes' : 'Save link'}
                  </button>
                </div>
              </form>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}

      <div className="layout">
        <nav className="side" aria-label="Views and folders">
          <div className="side-brand">
            <div className="side-year">2027</div>
            <div className="side-sub">BOOKMARKS</div>
          </div>
          {navItem(HOME, 'Home', null, 'home')}
          {navItem(ALL, 'All links', data.bookmarks.length, 'all')}
          {navItem(TODO, 'To-do', data.todos.filter(t => !t.done).length || null, 'todo')}
          {navItem(NOTES, 'Notes', data.notes.length || null, 'note')}
          <h2 className="side-label" title="Drag a folder to reorder, or Alt+Up / Alt+Down">Folders</h2>
          <div className="side-folders">
            {folders.map(f => navItem(f, f, data.bookmarks.filter(x => folderOf(x) === f).length, null, folderProps(f)))}
          </div>
          <div className="season-box" aria-label="Season">
            <div className="season-head">
              <span>Seasons</span>
              <div style={{ display: 'flex', gap: 4 }}>
                <button type="button" className="season-auto" onClick={e => openPanel('hiker', e)}>Hiker</button>
                <button type="button" className={`season-auto${season === 'auto' ? ' active' : ''}`} onClick={() => setSeason('auto')}>Auto</button>
              </div>
            </div>
            <div className="season-grid">
              {[['spring', 'Spring'], ['summer', 'Summer'], ['autumn', 'Autumn'], ['winter', 'Winter']].map(([id, label]) => (
                <button key={id} type="button" className={season === id ? 'active' : ''} onClick={() => setSeason(id)}>{label}</button>
              ))}
            </div>
          </div>
          <div className="side-footer">
            <span className={`sync-dot${syncing ? ' busy' : err ? ' err' : ''}`} aria-hidden="true" />
            <span>{syncText}</span>
          </div>
        </nav>
        <main>
          <header className="shell-head">
            <form className="search" role="search" onSubmit={e => e.preventDefault()}>
              <I n="search" />
              <input id="q" type="search" placeholder="Search links" aria-label="Search links by title, address or folder" autoComplete="off"
                value={q} onChange={e => setQ(e.target.value)} onKeyDown={e => e.key === 'Escape' && setQ('')} />
              <kbd>/</kbd>
            </form>
            <div className="head-actions">
              <div className="theme-switcher" role="group" aria-label="Time of day theme">
                {[
                  ['auto', 'Auto', 'Auto'],
                  ['dawn', <Sunrise key="d" size={15} />, 'Dawn'],
                  ['day', <Sun key="s" size={15} />, 'Day'],
                  ['dusk', <Sunset key="u" size={15} />, 'Dusk'],
                  ['night', <Moon key="m" size={15} />, 'Night'],
                ].map(([id, icon, label]) => (
                  <button key={id} type="button" className={`theme-btn${theme === id ? ' active' : ''}`} title={label} aria-label={label} onClick={() => setTheme(id)}>{icon}</button>
                ))}
              </div>
              <button className="btn primary add-btn" data-panel-btn aria-expanded={panel === 'add'} onClick={openAdd}><I n="plus" /><span>Add link</span></button>
              <button className="btn account-btn" data-panel-btn aria-expanded={panel === 'account'} aria-label={`Account and sync: ${err ? `not synced, ${err}` : syncText}`}
                onClick={e => openPanel('account', e)}>
                <span className={`sync-dot${syncing ? ' busy' : err ? ' err' : ''}`} aria-hidden="true" />
                <span className="state">{syncText}</span>
                <I n="user" />
              </button>
            </div>
          </header>
          {homeMode ? (
            <Home data={data} update={update} top={top} track={track} forget={forget} toast={toast} openAdd={openAdd} openImport={() => fileRef.current.click()} loaded={loaded} progressPct={progressPct} todosDone={todosDone} todosTotal={todosTotal}>
              {data.bookmarks.length > 0 && (
                <section className="section">
                  <h2>Recently saved <button className="btn small" style={{ marginLeft: 'auto' }} onClick={() => select(ALL)}>All links</button></h2>
                  <ul className="links">{data.bookmarks.map((b, i) => [b, i]).sort(([a], [b]) => String(b.savedAt || '').localeCompare(String(a.savedAt || ''))).slice(0, 6).map(r => row(r, true))}</ul>
                </section>
              )}
            </Home>
          ) : !q && view === TODO ? <Todo data={data} update={update} toast={toast} />
            : !q && view === NOTES ? <Notes data={data} update={update} toast={toast} />
            : (
              <div className="wrap">
                {/* Phones have no sidebar: All links starts with the folder list; a folder has a way back to it. */}
                {!query && view === ALL && !!folders.length && (
                  <nav className="folder-list" aria-label="Folders">
                    <h2>Folders</h2>
                    <ul>{folders.map(f => (
                      <li key={f}><button onClick={() => select(f)}><Line f={f} /><span className="name">{f}</span>
                        <span className="count">{data.bookmarks.filter(x => folderOf(x) === f).length}</span><I n="right" /></button></li>
                    ))}</ul>
                  </nav>
                )}
                {!query && view !== ALL && <button className="btn small ghost folder-back" onClick={() => select(ALL)}><I n="left" /><span>All folders</span></button>}
                <div className="page-head">
                  {renaming
                    ? <input className="rename-input" aria-label="Folder name" autoComplete="off" autoFocus defaultValue={view}
                        onFocus={e => e.target.select()} onBlur={e => commitRename(e.target.value)}
                        onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') setRenaming(false); }} />
                    : <h1>{!query && view !== ALL && <Line f={view} lg />}{query ? `Results for “${q.trim()}”` : view === ALL ? 'All links' : view}</h1>}
                  <span className="sub">{plural(rows.length, 'link')}</span>
                  {!renaming && !query && view !== ALL && (
                    <div className="tools">
                      <button className="btn small" onClick={() => setRenaming(true)}><I n="pencil" /><span>Rename</span></button>
                      <button className="btn small danger" onClick={deleteFolder}><I n="trash" /><span>Delete folder</span></button>
                    </div>
                  )}
                </div>
                {!rows.length && !loaded && !query ? (
                  <ul className="skeleton" aria-label="Loading your links">{[0, 1, 2, 3, 4, 5].map(k => <li key={k} />)}</ul>
                ) : rows.length ? (
                  <ul className="links">{rows.map(r => row(r))}</ul>
                ) : (
                  <div className="empty">
                    <div className="circle"><I n={query ? 'search' : data.bookmarks.length ? 'folder' : 'bookmark'} /></div>
                    <strong>{query ? 'No links match' : data.bookmarks.length ? 'This folder is empty' : 'No links yet'}</strong>
                    <span>{query ? 'Try another word, or part of the address.' : 'Save one with Add link.'}</span>
                    {!query && <button className="btn primary" onClick={openAdd}><I n="plus" /><span>Add link</span></button>}
                  </div>
                )}
                {query && (
                  <p className="web-row"><I n="globe" />
                    <a className="link-btn" href={`https://www.google.com/search?q=${encodeURIComponent(q.trim())}`} target="_blank" rel="noopener">Search the web for “{q.trim()}”</a>
                  </p>
                )}
              </div>
            )}
        </main>
      </div>

      <nav className="tabbar" aria-label="Views">
        {[[HOME, 'Home', 'home'], [ALL, 'Links', 'all'], [TODO, 'To-do', 'todo'], [NOTES, 'Notes', 'note']].map(([v, l, icon]) => (
          <button key={v} aria-current={(v === ALL ? linkView : cur(v)) ? 'page' : undefined} onClick={() => select(v === ALL && linkView ? view : v)}><I n={icon} /><span>{l}</span></button>
        ))}
      </nav>
      <button className="fab" data-panel-btn aria-label="Add link" onClick={openAdd}><I n="plus" /></button>

      <div id="toast" role="status" className={toastS ? 'show' : ''} onMouseEnter={() => holdToast(true)} onMouseLeave={() => holdToast(false)}
        onFocus={() => holdToast(true)} onBlur={() => holdToast(false)}>
        {toastS && <span>{toastS.text}</span>}
        {toastS?.action && <button onClick={() => { setToastS(null); toastS.action.run(); }}>{toastS.action.label}</button>}
      </div>
    </>
  );
}

// Folder chips for Add / Edit link: one per line, a filter box once there are many, and "New folder".
function FolderPick({ folders, adding, setAdding }) {
  const [filter, setFilter] = useState('');
  const shown = folders.filter(f => f.toLowerCase().includes(filter.trim().toLowerCase()));
  return (
    <div className="field">
      <span className="lbl" id="fold-l">Folder</span>
      {folders.length > 8 && (
        <span className="input-wrap"><I n="search" />
          <input className="folder-filter" type="search" placeholder="Find a folder" aria-label="Find a folder" autoComplete="off" value={filter} onChange={e => setFilter(e.target.value)} />
        </span>
      )}
      <div className="folder-pick" role="radiogroup" aria-labelledby="fold-l">
        {shown.map(f => {
          const on = !adding.newFolder && adding.folder === f;
          return (
            <button key={f} type="button" role="radio" aria-checked={on} onClick={() => setAdding(a => ({ ...a, folder: f, newFolder: false, error: '' }))}>
              <Line f={f} /><span>{f}</span>
            </button>
          );
        })}
        <button type="button" role="radio" aria-checked={!!adding.newFolder} className="new"
          onClick={() => setAdding(a => ({ ...a, newFolder: true, folder: filter.trim(), error: '' }))}><I n="plus" /><span>New folder</span></button>
      </div>
      {adding.newFolder && (
        <span className="input-wrap">
          <I n="folder" />
          <input autoFocus required autoComplete="off" maxLength={60} placeholder="Name the new folder" aria-label="New folder name" value={adding.folder}
            onChange={e => setAdding(a => ({ ...a, folder: e.target.value }))} />
        </span>
      )}
    </div>
  );
}

function Row({ b, i, showFolder, data, update, toast, select, track, edit }) {
  const [copied, setCopied] = useState(false);
  const [open, setOpen] = useState(false); // phones: copy / edit / delete behind "more"
  const li = useRef();
  useEffect(() => {
    if (!open) return;
    const away = e => !li.current?.contains(e.target) && setOpen(false);
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  const name = b.title || host(b.url);
  // No "are you sure?": the toast's Undo puts it back.
  const del = () => {
    const was = { bookmarks: data.bookmarks, folders: data.folders };
    update(d => ({ bookmarks: d.bookmarks.filter((_, j) => j !== i) }));
    toast('Link deleted', { label: 'Undo', run: () => update(() => was) });
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(b.url); } catch { return toast('Couldn’t copy. Your browser blocked the clipboard.'); }
    setCopied(true);
    setTimeout(() => setCopied(false), 1200);
  };
  return (
    <li ref={li} className={`link-row${open ? ' open' : ''}`}>
      <span className="fav"><Favicon url={b.url} icon={b.icon} /></span>
      <div className="info">
        <a href={safeHref(b.url)} target="_blank" rel="noopener" title={b.url} onClick={() => track(b.url)} onAuxClick={e => e.button === 1 && track(b.url)}>{name}</a>
        <div className="meta">{host(b.url)}</div>
      </div>
      {showFolder ? <button className="folder-tag" title={`Open ${folderOf(b)}`} onClick={() => select(folderOf(b))}><Line f={folderOf(b)} /><span>{folderOf(b)}</span></button> : null}
      <div className="row-actions">
        <button className={`icon-btn${copied ? ' done' : ''}`} title="Copy address" aria-label={`Copy address of ${name}`} onClick={copy}><I n={copied ? 'check' : 'copy'} /></button>
        <button className="icon-btn" title="Edit or move" aria-label={`Edit or move ${name}`} onClick={e => { setOpen(false); edit(i, e); }}><I n="pencil" /></button>
        <button className="icon-btn danger" title="Delete" aria-label={`Delete ${name}`} onClick={del}><I n="trash" /></button>
      </div>
      <button className="icon-btn more" aria-label={`Actions for ${name}`} aria-expanded={open} onClick={() => setOpen(o => !o)}><I n="more" /></button>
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
      <div className="page-head">
        <h1>To-do</h1>
        <span className="sub">{open} open</span>
        {open !== todos.length && (
          <div className="tools">
            <button className="btn small" onClick={() => {
              const before = data.todos;
              save(data.todos.filter(t => !t.done));
              toast('Finished tasks cleared', { label: 'Undo', run: () => save(before) });
            }}><I n="trash" /><span>Clear finished</span></button>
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
        <input className="input" placeholder="Add a task and press Enter" aria-label="New task" autoComplete="off" maxLength={300} value={text} onChange={e => setText(e.target.value)} />
      </form>
      {todos.length ? (
        <ul className="todo-list">
          {todos.map(t => (
            <li key={t.id} className={t.done ? 'done' : ''}>
              <label>
                <input type="checkbox" checked={!!t.done} onChange={e => save(data.todos.map(x => (x.id === t.id ? { ...x, done: e.target.checked } : x)))} />
                <span className="todo-text">{t.text}</span>
              </label>
              <button className="icon-btn danger" aria-label={`Delete task: ${t.text}`} title="Delete task" onClick={() => {
                const before = data.todos;
                save(data.todos.filter(x => x.id !== t.id));
                toast('Task deleted', { label: 'Undo', run: () => save(before) });
              }}><I n="trash" /></button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <div className="circle"><I n="todo" /></div>
          <strong>Nothing to do</strong>
          <span>Tasks you add here sync to the extension and your other devices.</span>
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
