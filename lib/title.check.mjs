// Self-check for title parsing and the private-address guard: node lib/title.check.mjs
import assert from 'node:assert/strict';
import { parseTitle, parseIcon, isPrivate } from './title.js';

assert.equal(parseTitle('<html><head><title>  Prompts &amp; more\n</title></head>'), 'Prompts & more');
assert.equal(parseTitle('<meta content="Plain Name" property="og:title"><title>Plain Name | Site</title>'), 'Plain Name');
assert.equal(parseTitle("<meta property='og:title' content='It&#39;s here'>"), "It's here");
assert.equal(parseTitle('<meta property="og:title" content=""><title>Fallback</title>'), 'Fallback');
assert.equal(parseTitle('<p>no title</p>'), null);

assert.equal(parseIcon('<link rel="icon" href="/favicon.svg"><link rel="apple-touch-icon" href="/a.png">', 'https://x.dev/p/q'), 'https://x.dev/a.png');
assert.equal(parseIcon("<link rel='shortcut icon' href='img/f.ico?v=1&amp;b=2'>", 'https://x.dev/p/'), 'https://x.dev/p/img/f.ico?v=1&b=2');
assert.equal(parseIcon('<link rel=icon href=//cdn.x.dev/i.png>', 'https://x.dev/'), 'https://cdn.x.dev/i.png');
assert.equal(parseIcon('<link rel="stylesheet" href="/s.css"><link rel="icon" href="javascript:alert(1)">', 'https://x.dev/'), null);
assert.equal(parseIcon('<title>none</title>', 'https://x.dev/'), null);

for (const ip of ['127.0.0.1', '10.1.2.3', '192.168.0.1', '172.20.0.1', '169.254.169.254', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '0.0.0.0', '100.64.0.1'])
  assert.ok(isPrivate(ip), ip);
for (const ip of ['76.76.21.21', '8.8.8.8', '172.32.0.1', '2606:4700::1111'])
  assert.ok(!isPrivate(ip), ip);
console.log('title checks passed');
