'use client';
// Same account as the extension: email + password, with emailed codes for sign-up and password reset.
import { useState } from 'react';
import { supabase } from '../lib/sync';
import { I } from '../lib/icons';

// Password box with an eye button that shows or hides what you typed.
function Password(props) {
  const [shown, setShown] = useState(false);
  return (
    <span className="input-wrap pw">
      <input {...props} type={shown ? 'text' : 'password'} minLength={6} required />
      <button type="button" className="pw-eye" onClick={() => setShown(s => !s)} aria-label={shown ? 'Hide password' : 'Show password'} title={shown ? 'Hide password' : 'Show password'}>
        <I n={shown ? 'eye-off' : 'eye'} />
      </button>
    </span>
  );
}

// Supabase's messages, in plain words.
const plain = m => /invalid login credentials/i.test(m) ? 'That email and password don’t match. Check them, or reset your password.'
  : /rate limit/i.test(m) ? 'Too many emails were sent in the last hour. Wait a while and try again.'
  : /failed to fetch/i.test(m) ? 'Couldn’t reach the server. Check your connection and try again.'
  : /already registered/i.test(m) ? 'There’s already an account with that email. Sign in instead.'
  : /token has expired|invalid/i.test(m) ? 'That code didn’t work. It may have expired: send a new one.'
  : m;

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pending, setPending] = useState(null); // 'signup' | 'reset' while waiting for the emailed code
  const [busy, setBusy] = useState(null); // which button is working
  const [note, setNote] = useState('');
  const [hint, setHint] = useState('');

  const step = async (which, fn) => {
    setNote(''); setBusy(which);
    try { await fn(); } catch (e) { setNote(plain(e.message || String(e))); } finally { setBusy(null); }
  };
  const ok = ({ error, data }) => { if (error) throw error; return data; };

  const submit = e => {
    e.preventDefault();
    if (!pending) return step('main', async () => ok(await supabase.auth.signInWithPassword({ email: email.trim(), password })));
    step('main', async () => {
      const token = code.trim(), mail = email.trim();
      if (pending === 'signup') {
        // 'email' is the current type for a sign-up code; older Supabase versions only know 'signup'.
        const r = await supabase.auth.verifyOtp({ email: mail, token, type: 'email' });
        if (r.error) ok(await supabase.auth.verifyOtp({ email: mail, token, type: 'signup' }));
      } else {
        if (newPw.length < 6) throw new Error('Choose a new password of at least 6 characters.');
        ok(await supabase.auth.verifyOtp({ email: mail, token, type: 'recovery' }));
        ok(await supabase.auth.updateUser({ password: newPw }));
      }
    });
  };
  const signUp = e => {
    if (!e.target.form.reportValidity()) return;
    step('signup', async () => {
      const d = ok(await supabase.auth.signUp({ email: email.trim(), password }));
      if (d.session) return; // email confirmation is off in Supabase
      setPending('signup'); setCode(''); setPassword('');
      setHint(`We emailed a code to ${email.trim()}. Enter it to finish creating your account.`);
    });
  };
  const forgot = () => {
    if (!email.trim()) return setNote('Enter your email first, then choose Forgot password.');
    step('forgot', async () => {
      ok(await supabase.auth.resetPasswordForEmail(email.trim()));
      setPending('reset'); setCode(''); setNewPw('');
      setHint(`If ${email.trim()} has an account, we emailed it a code. Enter it and choose a new password.`);
    });
  };
  const resend = () => step('resend', async () => {
    if (pending === 'reset') ok(await supabase.auth.resetPasswordForEmail(email.trim()));
    else ok(await supabase.auth.resend({ type: 'signup', email: email.trim() }));
    setHint(`New code sent to ${email.trim()}.`);
  });
  const mainLabel = pending === 'reset' ? 'Save password' : pending ? 'Confirm' : 'Sign in';
  const working = { 'Sign in': 'Signing in…', Confirm: 'Confirming…', 'Save password': 'Saving…' }[mainLabel];

  return (
    <div className="landing">
    <header className="landing-head">
      <div className="brand"><img src="/icon-192.png" alt="" /><span className="brand-name"><b>Bookmarks</b><small>Links, to-dos and notes</small></span></div>
      <a className="btn small" href="#signin">Sign in</a>
    </header>
    <main className="login">
      <section className="intro">
        <h1>Every link you need, one click away, on every device.</h1>
        <p className="lead">Bookmarks keeps your saved websites in colour-coded folders, next to your to-do list and notes.
          It syncs with the URL Bookmarker browser extension, so what you save on one device is on all of them.</p>
        <ul className="features">
          {FEATURES.map(([icon, title, text]) => (
            <li key={title}><span className="f-icon"><I n={icon} /></span><span><b>{title}</b><br />{text}</span></li>
          ))}
        </ul>
      </section>
      <form className="login-card" id="signin" onSubmit={submit} aria-busy={!!busy}>
        <div style={{ display: 'grid', gap: 6 }}>
          <h2>{pending ? 'Check your email' : 'Sign in'}</h2>
          <p>{pending ? hint : 'Your links, to-dos and notes on any device. Already use the URL Bookmarker extension? Use the same account.'}</p>
        </div>
        {!pending ? (
          <div className="fields">
            <label className="field">Email <input type="email" autoComplete="username" spellCheck="false" required value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label className="field"><span className="lbl">Password <span className="opt">at least 6 characters</span></span>
              <Password autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
            </label>
            <button className="link-btn" style={{ justifySelf: 'start' }} type="button" onClick={forgot} disabled={!!busy}>{busy === 'forgot' ? 'Sending a code…' : 'Forgot password?'}</button>
          </div>
        ) : (
          <div className="fields">
            <label className="field">Code from the email
              <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} required autoFocus value={code} onChange={e => setCode(e.target.value)} />
            </label>
            {pending === 'reset' && (
              <label className="field"><span className="lbl">New password <span className="opt">at least 6 characters</span></span>
                <Password autoComplete="new-password" value={newPw} onChange={e => setNewPw(e.target.value)} />
              </label>
            )}
            <button className="link-btn" style={{ justifySelf: 'start' }} type="button" onClick={resend} disabled={!!busy}>{busy === 'resend' ? 'Sending…' : 'Send a new code'}</button>
          </div>
        )}
        <p className="note" role="alert">{note}</p>
        <div className="buttons">
          {pending
            ? <button className="btn" type="button" onClick={() => { setPending(null); setNote(''); }}>Back</button>
            : <button className="btn" type="button" onClick={signUp} disabled={!!busy}>{busy === 'signup' ? 'Creating…' : 'Create account'}</button>}
          <button className={`btn primary${busy === 'main' ? ' busy' : ''}`} type="submit" disabled={!!busy}>{busy === 'main' ? working : mainLabel}</button>
        </div>
      </form>
    </main>
    <Tour />
    <footer className="landing-foot">
      <span>Developed by <b>Lakshay Kumar</b></span>
      <span>Powered by <a href="https://supabase.com" target="_blank" rel="noopener">Supabase</a> · Free to use · Your data stays in your own account</span>
    </footer>
    </div>
  );
}

const FEATURES = [
  ['folder', 'Folders for your links', 'Save any website and its title and icon are filled in for you. Sort links into folders, each with its own colour, and drag folders to reorder them.'],
  ['search', 'Find anything fast', 'Search every title, address and folder at once. Press / to start typing.'],
  ['todo', 'To-do list', 'Quick tasks you can tick off and clear, with Undo if you change your mind.'],
  ['note', 'Notes with pages', 'Rich-text notes with headings, checklists and links, split into tabs.'],
  ['sync', 'Syncs everywhere', 'Works with the URL Bookmarker extension and on every device you sign in on. Install it as an app on your phone or computer.'],
];
// What's inside: one section per part of the app, each with a screenshot (sample data). They come into view as you scroll.
const SHOTS = [
  {
    id: 'links', w: 1280, h: 800, title: 'All your links, sorted into folders',
    text: 'Paste any web address and Bookmarks reads the page’s title and icon for you. Keep links in folders like Work, Reading or Travel. Every folder has its own colour, so you spot it at a glance.',
    points: ['Search every title, address and folder at once', 'Edit a link or move it to another folder', 'Drag folders into the order you like', 'Deleted something by mistake? Undo puts it back'],
  },
  {
    id: 'notes', w: 1280, h: 800, title: 'Notes that keep up with you',
    text: 'Write trip plans, meeting notes or reading lists with real formatting. Split a long note into pages with tabs.',
    points: ['Headings, lists, quotes and links', 'Checklists you can tick off', 'Saved as you type', 'Copy a page with its formatting'],
  },
  {
    id: 'todo', w: 1280, h: 800, title: 'A simple to-do list',
    text: 'Type a task and press Enter. Tick it off when it’s done and clear the finished ones in one go.',
    points: ['Open tasks always come first', 'Undo for every delete', 'The same list in the browser extension'],
  },
  {
    id: 'phone', w: 390, h: 844, title: 'Made for your phone too',
    text: 'Install Bookmarks on your phone’s home screen and it works like an app. On Android, share a page from any app straight into a folder.',
    points: ['Big buttons and a tab bar for one-handed use', 'Your folders right at the top of Links', 'Works offline with what you’ve already loaded'],
  },
];

function Tour() {
  return (
    <section className="tour" aria-labelledby="tour-h">
      <h2 id="tour-h">See what’s inside</h2>
      {SHOTS.map((s, i) => (
        <article key={s.id} className={`tour-row${i % 2 ? ' flip' : ''}${s.id === 'phone' ? ' phone' : ''}`}>
          <div className="tour-text">
            <h3>{s.title}</h3>
            <p>{s.text}</p>
            <ul>{s.points.map(p => <li key={p}><I n="check" />{p}</li>)}</ul>
          </div>
          <img src={`/screens/${s.id}.webp`} width={s.w} height={s.h} loading="lazy" decoding="async" alt={`Screenshot of ${s.title.toLowerCase()}`} />
        </article>
      ))}
    </section>
  );
}
