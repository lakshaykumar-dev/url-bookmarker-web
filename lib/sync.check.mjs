// Self-check for the sync rules: node lib/sync.check.mjs
import assert from 'node:assert/strict';
process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'https://example.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_KEY ||= 'x';
const { EMPTY, stampChanges, mergeSync } = await import('./sync.js');

const link = (url, folder = 'Work', title = url) => ({ url, folder, title });
const web0 = stampChanges(EMPTY, { ...EMPTY, bookmarks: [link('a'), link('b')], folders: ['Work'] });
let ext = mergeSync(EMPTY, web0); // the extension pulls both links
assert.deepEqual(ext.bookmarks.map(b => b.url).sort(), ['a', 'b']);

await new Promise(r => setTimeout(r, 5));
const web1 = stampChanges(web0, { ...web0, bookmarks: [link('b')] }); // website deletes a
assert.ok(web1.stamps['b:a\nWork'].del);
ext = mergeSync(ext, web1);
assert.deepEqual(ext.bookmarks.map(b => b.url), ['b'], 'delete reaches the other side');

await new Promise(r => setTimeout(r, 5));
const ext2 = stampChanges(ext, { ...ext, bookmarks: [link('b', 'Work', 'Renamed')] }); // extension renames b
const web2 = mergeSync(web1, ext2);
assert.equal(web2.bookmarks[0].title, 'Renamed', 'newer edit wins');

const named = stampChanges(web2, { ...web2, name: 'Sam' });
assert.equal(mergeSync(web2, named).name, 'Sam', 'greeting name syncs');
console.log('sync checks passed');
