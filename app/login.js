'use client';
// Same account as the extension: email + password, with emailed codes for sign-up and password reset.
import { useState } from 'react';
import { supabase } from '../lib/sync';
import { I } from '../lib/icons';

// Password box with an eye button that shows or hides what you typed.
function Password(props) {
  const [shown, setShown] = useState(false);
  return (
    <span className="pw">
      <input {...props} type={shown ? 'text' : 'password'} minLength={6} required />
      <button type="button" className="pw-eye" onClick={() => setShown(s => !s)} aria-label={shown ? 'Hide password' : 'Show password'} title={shown ? 'Hide password' : 'Show password'}>
        <I n={shown ? 'eye-off' : 'eye'} />
      </button>
    </span>
  );
}

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [newPw, setNewPw] = useState('');
  const [pending, setPending] = useState(null); // 'signup' | 'reset' while waiting for the emailed code
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState('');
  const [hint, setHint] = useState('');

  const step = async fn => {
    setNote(''); setBusy(true);
    try { await fn(); } catch (e) {
      const m = e.message || String(e);
      setNote(/rate limit/i.test(m) ? 'Too many emails were sent in the last hour. Wait a while and try again.' : m === 'Failed to fetch' ? "Couldn't reach the server. Check your connection." : m);
    } finally { setBusy(false); }
  };
  const ok = ({ error, data }) => { if (error) throw error; return data; };

  const submit = e => {
    e.preventDefault();
    if (!pending) return step(async () => ok(await supabase.auth.signInWithPassword({ email: email.trim(), password })));
    step(async () => {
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
    step(async () => {
      const d = ok(await supabase.auth.signUp({ email: email.trim(), password }));
      if (d.session) return; // email confirmation is off in Supabase
      setPending('signup'); setCode(''); setPassword('');
      setHint(`We emailed a code to ${email.trim()}. Enter it to finish creating your account.`);
    });
  };
  const forgot = () => {
    if (!email.trim()) return setNote('Enter your email first.');
    step(async () => {
      ok(await supabase.auth.resetPasswordForEmail(email.trim()));
      setPending('reset'); setCode(''); setNewPw('');
      setHint(`If ${email.trim()} has an account, we emailed it a code. Enter it and choose a new password.`);
    });
  };
  const resend = () => step(async () => {
    if (pending === 'reset') ok(await supabase.auth.resetPasswordForEmail(email.trim()));
    else ok(await supabase.auth.resend({ type: 'signup', email: email.trim() }));
    setHint(`New code sent to ${email.trim()}.`);
  });

  return (
    <main className="login">
      <form className={`home-settings sync-panel${busy ? ' busy' : ''}`} onSubmit={submit}>
        <div className="brand"><img src="/icon.png" alt="" /><span>Bookmarks<small>Developed by Lakshay</small></span></div>
        <strong>{pending ? 'Check your email' : 'Sign in'}</strong>
        <p className="hint">{pending ? hint : 'Use the same account as the URL Bookmarker extension. Your links, to-dos and notes are here on any device.'}</p>
        {!pending ? (
          <div className="acct-fields">
            <label>Email <input type="email" autoComplete="username" spellCheck="false" required value={email} onChange={e => setEmail(e.target.value)} /></label>
            <label><span className="lbl">Password <span className="opt">at least 6 characters</span></span>
              <Password autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} />
            </label>
            <button className="link-btn" type="button" onClick={forgot}>Forgot password?</button>
          </div>
        ) : (
          <div className="acct-fields">
            <label>Code from the email
              <input inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength={10} required autoFocus value={code} onChange={e => setCode(e.target.value)} />
            </label>
            {pending === 'reset' && (
              <label><span className="lbl">New password <span className="opt">at least 6 characters</span></span>
                <Password autoComplete="new-password" value={newPw} onChange={e => setNewPw(e.target.value)} />
              </label>
            )}
            <button className="link-btn" type="button" onClick={resend}>Send a new code</button>
          </div>
        )}
        <p className="note">{note}</p>
        <div className="sync-buttons">
          {pending
            ? <button className="btn small" type="button" onClick={() => { setPending(null); setNote(''); }}>Back</button>
            : <button className="btn small" type="button" onClick={signUp}>Create account</button>}
          <button className="btn small primary-btn" type="submit">{pending === 'reset' ? 'Save password' : pending ? 'Confirm' : 'Sign in'}</button>
        </div>
      </form>
    </main>
  );
}
