// Sync with the extension: same Supabase row (bookmarker_data), same merge rules as the extension's
// shared.js / background.js. Keep these in step with the extension, or the two will fight.
import { createClient } from '@supabase/supabase-js';

export const supabase = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_KEY);

export const EMPTY = { name: '', zones: undefined, bookmarks: [], folders: [], todos: [], notes: [], stamps: {} };

const bKey = b => `b:${b.url}\n${b.folder || 'Unsorted'}`;
const fKey = f => `f:${f}`;
const tKey = t => `t:${t.id}`;
const nKey = n => `n:${n.id}`;

// Copied from the extension's shared.js mergeSync: a = this device, b = the account's copy. Newest stamp wins.
export function mergeSync(a, b) {
  const sa = a.stamps || {}, sb = b.stamps || {};
  const stamps = { ...sa };
  for (const [k, s] of Object.entries(sb)) if (!stamps[k] || s.t > stamps[k].t) stamps[k] = s;
  const alive = k => !stamps[k]?.del;
  const pick = (mine = [], theirs = [], key) => {
    const other = new Map(theirs.map(x => [key(x), x]));
    const newer = k => other.has(k) && (sb[k]?.t ?? 0) > (sa[k]?.t ?? 0);
    const own = mine.filter(x => alive(key(x))).map(x => (newer(key(x)) ? other.get(key(x)) : x));
    const have = new Set(own.map(key));
    const fresh = theirs.filter(x => alive(key(x)) && !have.has(key(x)) && have.add(key(x)));
    return [own, fresh];
  };
  const [ownB, freshB] = pick(a.bookmarks, b.bookmarks, bKey);
  const [ownF, freshF] = pick(a.folders, b.folders, fKey);
  const [ownT, freshT] = pick(a.todos, b.todos, tKey);
  const [ownN, freshN] = pick(a.notes, b.notes, nKey);
  const bookmarks = [...freshB, ...ownB];
  const folders = [...ownF, ...freshF];
  if ((sb['o:folders']?.t ?? 0) >= (sa['o:folders']?.t ?? 0)) {
    const rank = new Map((b.folders || []).map((f, i) => [f, i]));
    folders.sort((x, y) => (rank.get(x) ?? Infinity) - (rank.get(y) ?? Infinity));
  }
  for (const x of bookmarks) if (!folders.includes(x.folder || 'Unsorted')) folders.push(x.folder || 'Unsorted');
  const setting = k => (b[k] !== undefined && (sb[`p:${k}`]?.t ?? 0) >= (sa[`p:${k}`]?.t ?? 0) ? b[k] : a[k]);
  return { name: setting('name') || '', zones: setting('zones'), bookmarks, folders, todos: [...freshT, ...ownT], notes: [...freshN, ...ownN], stamps: Object.fromEntries(Object.entries(stamps).sort(([x], [y]) => (x < y ? -1 : 1))) };
}

export const fingerprint = s => JSON.stringify([
  s.name || '', s.zones ?? null, s.bookmarks.map(bKey).sort(), s.folders, s.stamps,
  (s.todos || []).map(t => JSON.stringify([t.id, t.text, t.done])).sort(),
  (s.notes || []).map(n => JSON.stringify([n.id, n.title, n.tabs ?? n.html ?? n.body])).sort(),
]);

// What background.js does on every local change: stamp adds/edits {t} and removes {t, del}.
export function stampChanges(prev, next) {
  const now = Date.now(), stamps = { ...next.stamps };
  const diff = (was = [], is = [], key) => {
    if (was === is) return;
    const before = new Map(was.map(x => [key(x), JSON.stringify(x)]));
    const after = new Map(is.map(x => [key(x), JSON.stringify(x)]));
    for (const [k, v] of after) if (before.get(k) !== v) stamps[k] = { t: now };
    for (const k of before.keys()) if (!after.has(k)) stamps[k] = { t: now, del: true };
  };
  diff(prev.bookmarks, next.bookmarks, bKey);
  diff(prev.folders, next.folders, fKey);
  const shared = (list, a, b) => list.filter(f => a.includes(f) && b.includes(f)).join('\n');
  if (shared(prev.folders, prev.folders, next.folders) !== shared(next.folders, prev.folders, next.folders)) stamps['o:folders'] = { t: now };
  diff(prev.todos, next.todos, tKey);
  diff(prev.notes, next.notes, nKey);
  for (const k of ['name', 'zones']) if (JSON.stringify(prev[k] ?? null) !== JSON.stringify(next[k] ?? null)) stamps[`p:${k}`] = { t: now };
  return { ...next, stamps };
}

// Read the account's row, merge `mine` into it, write it back if it changed. Returns the merged copy.
export async function syncWith(mine, userId) {
  const { data: rows, error } = await supabase.from('bookmarker_data').select('data');
  if (error) throw error;
  const got = rows?.[0]?.data;
  const remote = { ...EMPTY };
  if (got) for (const k of Object.keys(got)) if (got[k] != null) remote[k] = got[k];
  for (const k of ['bookmarks', 'folders', 'todos', 'notes']) if (!Array.isArray(remote[k])) remote[k] = [];
  const merged = mergeSync(mine, remote);
  if (!got || fingerprint(merged) !== fingerprint(remote)) {
    const { error: e } = await supabase.from('bookmarker_data')
      .upsert({ user_id: userId, data: merged, updated_at: new Date().toISOString() });
    if (e) throw e;
  }
  return merged;
}
