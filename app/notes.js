'use client';
// Notes with tabs, like the extension: {id, title, tabs: [{id, title, html, body}], body, updated}.
// Notes from before tabs have only html/body and open as one tab, "Page 1" (id "main").
import { useEffect, useRef, useState } from 'react';
import { I } from '../lib/icons';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
const textToHtml = s => (s || '').split('\n').map(l => `<div>${esc(l) || '<br>'}</div>`).join('');
const tabsOf = n => (n.tabs?.length ? n.tabs : [{ id: 'main', title: 'Page 1', html: n.html ?? textToHtml(n.body), body: n.body || '' }]);
const when = iso => {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
    : d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
};

// Keep only simple formatting: notes come from sync and pasted web pages.
const NOTE_TAGS = new Set(['B', 'STRONG', 'I', 'EM', 'U', 'S', 'STRIKE', 'H1', 'H2', 'H3', 'P', 'DIV', 'BR', 'UL', 'OL', 'LI', 'A', 'BLOCKQUOTE', 'CODE', 'PRE']);
const DROP_WITH_CONTENT = new Set(['SCRIPT', 'STYLE', 'TEMPLATE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'HEAD', 'TITLE', 'META', 'LINK']);
function cleanHtml(html) {
  const t = document.createElement('template');
  t.innerHTML = html;
  const walk = node => {
    for (const c of [...node.children]) {
      walk(c);
      const tag = c.tagName.toUpperCase();
      if (!NOTE_TAGS.has(tag)) { c.replaceWith(...(DROP_WITH_CONTENT.has(tag) ? [] : c.childNodes)); continue; }
      const cls = [...c.classList].filter(x => x === 'checklist' || x === 'checked');
      for (const a of [...c.attributes]) if (!(a.name === 'href' && tag === 'A' && /^(https?:|mailto:)/i.test(a.value.trim()))) c.removeAttribute(a.name);
      if (cls.length) c.className = cls.join(' ');
    }
  };
  walk(t.content);
  return t.innerHTML;
}

// The tab each note was last on (this device only).
const openTabs = () => { try { return JSON.parse(localStorage.getItem('noteTabs') || '{}'); } catch { return {}; } };

export default function Notes({ data, update, toast }) {
  const [noteId, setNoteId] = useState(null);
  const [draft, setDraft] = useState(null); // a new note isn't saved until you type in it
  const [tabMap, setTabMap] = useState(openTabs);
  const [renaming, setRenaming] = useState(null); // tab id
  const [saved, setSaved] = useState('');
  const textRef = useRef(), titleRef = useRef(), edRef = useRef();
  const loaded = useRef({ id: null, tab: null, html: '', title: '' });
  const timer = useRef(), nodes = useRef(null);

  const notes = [...(draft ? [draft] : []), ...data.notes].sort((a, b) => String(b.updated || '').localeCompare(String(a.updated || '')));
  const n = notes.find(x => x.id === noteId) || notes[0];
  const tabs = n ? tabsOf(n) : [];
  const tabId = n && (tabs.some(t => t.id === tabMap[n.id]) ? tabMap[n.id] : tabs[0].id);
  const tab = tabs.find(t => t.id === tabId);
  const setTab = (nId, tId) => setTabMap(m => { const x = { ...m, [nId]: tId }; localStorage.setItem('noteTabs', JSON.stringify(x)); return x; });

  // Change a note (fn gets it with its tabs) and save it.
  const commit = (id, fn) => {
    const base = draft?.id === id ? draft : data.notes.find(x => x.id === id);
    if (!base) return;
    const { html, ...d } = fn({ ...base, tabs: tabsOf(base) });
    const next = { ...d, body: d.tabs.map(t => (t.body || '').trim()).filter(Boolean).join('\n'), updated: new Date().toISOString() };
    if (draft?.id === id) setDraft(null);
    update(s => ({ notes: s.notes.some(x => x.id === id) ? s.notes.map(x => (x.id === id ? next : x)) : [next, ...s.notes] }));
  };

  // Fill the editor for another note or tab, or when sync changed it while you're not typing in it.
  useEffect(() => {
    if (!n || !textRef.current) return;
    nodes.current = { text: textRef.current, title: titleRef.current };
    const L = loaded.current, typing = edRef.current.contains(document.activeElement);
    if (L.id === n.id && L.tab === tabId && typing) return;
    if (L.id === n.id && L.tab === tabId && tab.html === L.html && n.title === L.title) return;
    if (document.activeElement !== titleRef.current || L.id !== n.id) titleRef.current.value = n.title || '';
    textRef.current.innerHTML = cleanHtml(tab.html ?? textToHtml(tab.body));
    loaded.current = { id: n.id, tab: tabId, html: textRef.current.innerHTML, title: n.title || '' };
    setSaved(n.id === draft?.id ? 'New note' : `Edited ${when(n.updated)}`);
  });

  // Saves 0.6 s after you stop typing, and when you leave the note or tab.
  const flush = () => {
    clearTimeout(timer.current);
    // On unmount React has already cleared the refs: read the (now detached) editor kept in `nodes`.
    const L = loaded.current, T = nodes.current;
    if (!L.id || !T) return;
    const title = T.title.value, html = T.text.innerHTML;
    if (L.title === title && html === L.html) return;
    const body = T.text.innerText;
    if (draft?.id === L.id && !title.trim() && !body.trim()) return; // still blank: keep it a draft
    loaded.current = { ...L, html, title };
    commit(L.id, d => ({ ...d, title, tabs: d.tabs.map(t => (t.id === L.tab ? { ...t, html, body } : t)) }));
    setSaved('Saved');
  };
  const onInput = () => {
    const t = textRef.current;
    if (/^(<br>|<div><br><\/div>)$/.test(t.innerHTML)) t.innerHTML = '';
    setSaved('Saving…');
    clearTimeout(timer.current);
    timer.current = setTimeout(flush, 600);
  };
  const latest = useRef();
  latest.current = flush;
  useEffect(() => {
    const save = () => latest.current();
    window.addEventListener('pagehide', save);
    return () => { window.removeEventListener('pagehide', save); save(); }; // leaving Notes saves too
  }, []);

  const open = id => { flush(); if (draft && draft.id !== id) setDraft(null); setNoteId(id); };
  const newNote = () => {
    flush();
    const d = draft || { id: crypto.randomUUID(), title: '', tabs: [{ id: crypto.randomUUID(), title: 'Page 1', html: '', body: '' }], body: '', updated: new Date().toISOString() };
    setDraft(d); setNoteId(d.id);
    setTimeout(() => titleRef.current?.focus());
  };
  const addTab = () => {
    flush();
    const id = crypto.randomUUID();
    commit(n.id, d => ({ ...d, tabs: [...d.tabs, { id, title: `Page ${d.tabs.length + 1}`, html: '', body: '' }] }));
    setTab(n.id, id); setRenaming(id);
  };
  const renameTab = (t, title) => {
    setRenaming(null);
    if (title && title !== t.title) commit(n.id, d => ({ ...d, tabs: d.tabs.map(x => (x.id === t.id ? { ...x, title } : x)) }));
  };
  const deleteTab = t => {
    flush();
    if (tabs.length < 2) return;
    if ((t.body || '').trim() && !confirm(`Delete the tab "${(t.title || '').trim() || 'Untitled'}" and its text?`)) return;
    const before = data.notes, i = tabs.indexOf(t);
    if (tabId === t.id) setTab(n.id, (tabs[i + 1] || tabs[i - 1]).id);
    commit(n.id, d => ({ ...d, tabs: d.tabs.filter(x => x.id !== t.id) }));
    toast('Tab deleted', { label: 'Undo', run: () => update(() => ({ notes: before })) });
  };
  const deleteNote = () => {
    clearTimeout(timer.current);
    if (n.id === draft?.id) { setDraft(null); setNoteId(null); return; }
    const count = tabs.length;
    if (!confirm(`Delete "${(n.title || '').trim() || 'Untitled'}"${count > 1 ? ` and all ${count} tabs` : ''}?`)) return;
    const before = data.notes;
    loaded.current = { id: null };
    update(s => ({ notes: s.notes.filter(x => x.id !== n.id) }));
    toast('Note deleted', { label: 'Undo', run: () => update(() => ({ notes: before })) });
  };
  const copy = async () => {
    const text = textRef.current.innerText.trim();
    if (!text) return toast('Nothing to copy on this page');
    const c = textRef.current.cloneNode(true);
    c.querySelectorAll('ul.checklist > li').forEach(li => li.prepend(li.classList.contains('checked') ? '☑ ' : '☐ '));
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'text/html': new Blob([c.innerHTML], { type: 'text/html' }), 'text/plain': new Blob([text], { type: 'text/plain' }) })]);
      toast('Copied with formatting');
    } catch (e) { toast(`Couldn't copy: ${e.message}`); }
  };

  // ---------- Formatting toolbar ----------
  // ponytail: execCommand is deprecated but every browser still supports it; swap for an editor library if it goes.
  const listOf = () => { const a = getSelection().anchorNode; return (a?.nodeType === 1 ? a : a?.parentElement)?.closest('.note-text ul'); };
  const tool = cmd => {
    if (!textRef.current.contains(getSelection().anchorNode)) textRef.current.focus();
    if (cmd === 'heading') document.execCommand('formatBlock', false, /^h2$/i.test(document.queryCommandValue('formatBlock')) ? 'div' : 'h2');
    else if (cmd === 'checklist') {
      if (listOf()?.classList.contains('checklist')) document.execCommand('insertUnorderedList');
      else { if (!listOf()) document.execCommand('insertUnorderedList'); listOf()?.classList.add('checklist'); }
    } else if (cmd === 'insertUnorderedList' && listOf()?.classList.contains('checklist')) listOf().classList.remove('checklist');
    else if (cmd === 'createLink') {
      const url = prompt('Link address (Ctrl+click a link to open it)', 'https://')?.trim();
      if (url && /^(https?:|mailto:)/i.test(url)) document.execCommand('createLink', false, url);
    } else document.execCommand(cmd);
    onInput();
  };
  const TOOLS = [['bold', <b>B</b>, 'Bold'], ['italic', <i>I</i>, 'Italic'], ['underline', <u>U</u>, 'Underline'], ['strikeThrough', <s>S</s>, 'Strikethrough'], null,
    ['heading', <b>H</b>, 'Heading'], ['insertUnorderedList', <I n="list" />, 'Bullet list'], ['insertOrderedList', <I n="olist" />, 'Numbered list'], ['checklist', <I n="todo" />, 'Checklist'], null,
    ['createLink', <I n="link" />, 'Add link'], ['removeFormat', <I n="clear" />, 'Clear formatting']];

  return (
    <section className="wrap notes">
      <div className="heading">
        <h2>Notes</h2>
        <span className="pill">{plural(notes.length, 'note')}</span>
        <div className="folder-actions">
          <button className="btn small primary-btn" title="New note" onClick={newNote}><I n="plus" /><span>New note</span></button>
        </div>
      </div>
      {n ? (
        <div className="notes-body">
          <div className="note-list" aria-label="Notes">
            {notes.map(x => {
              const title = (x.title || '').trim() || 'Untitled', count = tabsOf(x).length;
              return (
                <button key={x.id} className={`note-item${x.id === n.id ? ' active' : ''}`} title={`${title}\nEdited ${when(x.updated)}`} onClick={() => open(x.id)}>
                  <I n="note" /><strong>{title}</strong>
                  {count > 1 && <span className="count" title={plural(count, 'tab')}>{count}</span>}
                </button>
              );
            })}
          </div>
          <div className="note-editor" ref={edRef} onBlur={e => !e.currentTarget.contains(e.relatedTarget) && flush()}>
            <input ref={titleRef} className="note-title" placeholder="Title" aria-label="Note title" autoComplete="off" maxLength={200}
              onInput={onInput} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); textRef.current.focus(); } }} />
            <div className="note-tabs" role="tablist" aria-label="Tabs in this note">
              {tabs.map(t => (
                <div key={t.id} className={`note-tab${t.id === tabId ? ' active' : ''}`}>
                  {renaming === t.id ? (
                    <input autoFocus defaultValue={t.title || ''} maxLength={60} placeholder="Tab name" aria-label="Tab name"
                      onFocus={e => e.target.select()} onBlur={e => renameTab(t, e.target.value.trim())}
                      onKeyDown={e => { if (e.key === 'Enter') e.target.blur(); if (e.key === 'Escape') setRenaming(null); }} />
                  ) : (
                    <button type="button" className="tab-name" role="tab" aria-selected={t.id === tabId}
                      title={t.id === tabId ? 'Click to rename' : 'Open tab (double-click to rename)'}
                      onClick={() => (t.id === tabId ? setRenaming(t.id) : (flush(), setTab(n.id, t.id)))}
                      onDoubleClick={() => setRenaming(t.id)}>{(t.title || '').trim() || 'Untitled'}</button>
                  )}
                  {tabs.length > 1 && <button type="button" className="tab-x" title="Delete tab" onClick={() => deleteTab(t)}><I n="x" /></button>}
                </div>
              ))}
              <button type="button" className="tab-add" title="New tab" onClick={addTab}><I n="plus" /></button>
            </div>
            <div className="note-tools" role="toolbar" aria-label="Formatting" onMouseDown={e => e.preventDefault()}>
              {TOOLS.map((t, i) => (t ? <button key={t[0]} type="button" title={t[2]} onClick={() => tool(t[0])}>{t[1]}</button> : <span key={i} className="sep" />))}
            </div>
            <div ref={textRef} id="noteText" className="note-text" contentEditable suppressContentEditableWarning role="textbox" aria-multiline="true"
              aria-label="Note text" data-placeholder="Start writing…" onInput={onInput}
              onPaste={e => {
                const html = e.clipboardData.getData('text/html');
                if (!html) return;
                e.preventDefault();
                document.execCommand('insertHTML', false, cleanHtml(html));
              }}
              onClick={e => {
                const a = e.target.closest('a');
                if (a && (e.ctrlKey || e.metaKey)) return window.open(a.href, '_blank', 'noopener');
                const li = e.target.closest('ul.checklist > li');
                if (li && e.clientX < li.getBoundingClientRect().left) { li.classList.toggle('checked'); onInput(); }
              }} />
            <div className="note-foot">
              <span>{saved}</span>
              <span style={{ display: 'flex', gap: 8 }}>
                <button className="btn small" title="Copy this page with its formatting" onClick={copy}><I n="copy" /><span>Copy</span></button>
                <button className="btn small danger" title="Delete note" onClick={deleteNote}><I n="trash" /><span>Delete</span></button>
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="empty">
          <div className="circle"><I n="note" /></div>
          <strong>No notes yet</strong>
          <span>Notes you write here sync to the extension and your other devices too.</span>
          <button className="btn small primary-btn" onClick={newNote}><I n="plus" /><span>New note</span></button>
        </div>
      )}
    </section>
  );
}
